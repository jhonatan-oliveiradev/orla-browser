"""Orla campaign film: deterministic 24fps typography and motion compositor."""
from functools import lru_cache
from pathlib import Path
import math
import random
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS, DURATION = 1280, 720, 24, 15
PAPER, ICE, INK = "#edf2ec", "#a9e9ed", "#080e11"
WORK, OUT, WEBSITE = map(Path, sys.argv[1:4])
ROOT = WEBSITE / "public" / "orla-cinema" / "fonts"

FONT_PATHS = (WEBSITE / "app/manrope.woff2", ROOT / "ibm-plex-mono-500.woff2")

rng = random.Random(119)
y, x = np.indices((H, W), dtype=np.float32)
light = np.exp(-((x - 894) ** 2 / 440 ** 2 + (y - 430) ** 2 / 370 ** 2))
grain = np.random.default_rng(45).normal(0, .85, (H, W))
BASE = Image.fromarray(np.clip(np.stack([8 + 8*light + grain, 14 + 18*light + grain, 17 + 23*light + grain], -1), 0, 255).astype(np.uint8))
SCREENS = {key: Image.open(WORK / (key + ".png")).convert("RGB")
           for key in ("studio", "split", "widgets")}
DOTS = [(dx, dy, rng.random()) for dy in range(10, H, 10)
        for dx in range(10, W, 10) if rng.random() < .66]

def clamp(v):
    return max(0, min(v, 1))

def ease(v):
    v = clamp(v)
    return v * v * (3 - 2 * v)

def arrive(t, start=0, speed=.56):
    return 1 - (1 - clamp((t - start) / speed)) ** 3

@lru_cache
def font(size, mono=False):
    f = ImageFont.truetype(str(FONT_PATHS[int(mono)]), size)
    if not mono:
        try:
            f.set_variation_by_axes([650])
        except OSError:
            pass
    return f

@lru_cache
def glyphs(text, size, tone, tracking, mono):
    im = Image.new("RGBA", (W, int(size * 1.6)))
    draw = ImageDraw.Draw(im)
    pos = 0
    f = font(size, mono)
    for char in text:
        draw.text((pos, size * .13), char, font=f, anchor="lt", fill=tone)
        pos += f.getlength(char) + tracking
    return im.crop((0, 0, max(1, math.ceil(pos+3)), im.height))

def type_in(im, text, x, y, size, t=1, *, tone=PAPER, tracking=-1, mono=False, center=False):
    p = arrive(t)
    if p <= 0:
        return
    layer = glyphs(text, size, tone, tracking, mono)
    if center:
        x -= layer.width / 2
    # Keep the reveal aligned with the final baseline, not the moving line.
    shift = int((1 - p) * size * .54)
    reveal = min(layer.height, int(layer.height * (.14 + .86 * p)))
    layer = layer.crop((0, 0, layer.width, max(0, reveal - shift)))
    im.paste(layer, (int(x), int(y+shift)), layer)

def plot_fields(im, t, strength=1):
    d = ImageDraw.Draw(im)
    for dx, dy, rand in DOTS:
        phase = math.sin(dx*.012 + dy*.019 - t*2.05) + math.sin(dx*.009 - dy*.013 + t*1.1)
        if (phase + rand) * strength < 1.30:
            continue
        k = int(12 + 21*rand*strength)
        d.rectangle((dx, dy, dx + int(rand>.85), dy + int(rand>.85)), fill=(k, k+15, k+19))

def chrome(im, index, title, t):
    d = ImageDraw.Draw(im)
    for xx, yy, a, b in [(42, 42, 1, 1), (1238, 42, -1, 1),
                          (42, 678, 1, -1), (1238, 678, -1, -1)]:
        d.line([(xx,yy+13*b),(xx,yy),(xx+13*a,yy)], fill="#43626a")
    type_in(im, "ORLA  /  DESKTOP BROWSER", 70, 43, 14, t+.13, tone=ICE, tracking=2, mono=True)
    type_in(im, title, 70, 646, 13, t+.1, tone="#94b2b6", tracking=2, mono=True)
    type_in(im, index, 1118, 646, 13, t+.1, tone="#94b2b6", tracking=2, mono=True)
    for i in range(24):
        x = 506+i*11
        d.line((x,657,x,657+(7 if i%6==0 else 3)), fill="#466168" if i<=int(t*6) else "#25363b")

# The same center points / angles as the two rings and capsule in orla-mark-shape.ts.
def mark(im, cx, cy, scale, p, fine=False):
    d = ImageDraw.Draw(im)
    for radius, width, count, a, b in [(82.5,17,170,29.5,330.5),(46.5,17,115,31.1,328.9)]:
        x0, y0 = cx-radius*scale, cy-radius*scale
        x1, y1 = cx+radius*scale, cy+radius*scale
        if fine:
            for n in range(int(count*p)):
                angle = math.radians(a+(b-a)*n/count)
                for band in (-.41,-.13,.15,.43):
                    r = radius+width*band
                    px, py = cx+math.cos(angle)*r*scale,cy+math.sin(angle)*r*scale
                    size = 1.1 if n%13==0 else .55
                    d.ellipse((px-size, py-size, px+size, py+size), fill=ICE if n%13==0 else "#64979e")
        elif p>0:
            d.arc((x0,y0,x1,y1),a,a+(b-a)*p,fill="#82c6ce",width=max(1,round(width*scale)))
            d.arc((x0,y0,x1,y1),a,a+(b-a)*p,fill="#d7f4ee",width=max(1,round(width*scale*.27)))
    if p>.64:
        h=8*scale
        d.rounded_rectangle((cx+74*scale,cy-h,cx+74*scale+38*scale*ease((p-.64)/.36),cy+h),radius=h,fill=ICE)

def screen(im, key, x, y, w, *, reveal=1, tilt=0):
    if reveal<=0:
        return
    img = SCREENS[key]
    h = round(w*img.height/img.width)
    frame = Image.new("RGBA", (w+8,h+8), (0,0,0,0))
    d = ImageDraw.Draw(frame)
    d.rounded_rectangle((0,0,w+7,h+7),radius=11, fill="#101c20", outline="#699097", width=1)
    pixels = img.resize((w,h),Image.Resampling.LANCZOS)
    mask = Image.new("L",(w,h))
    ImageDraw.Draw(mask).rounded_rectangle((0,0,w-1,h-1),radius=8,fill=255)
    frame.paste(pixels,(4,4),mask)
    if tilt:
        frame = frame.rotate(tilt, resample=Image.Resampling.BICUBIC, expand=True)
    crop = frame.crop((0,0,math.ceil(frame.width*reveal),frame.height))
    im.paste(crop,(round(x),round(y)),crop)

def metric(im, x, y, count, p):
    d = ImageDraw.Draw(im)
    for i in range(count):
        if i/count>p:
            break
        hh=(5,9,6,13,6)[i%5]
        d.line((x+i*5,y-hh,x+i*5,y+hh),fill="#a2d6db" if i%5==3 else "#31535b")

def scene(i, t):
    im = BASE.copy()
    plot_fields(im, t + i*2.4, .72 if i in (0,4) else .64)
    d = ImageDraw.Draw(im)
    if i==0:
        chrome(im,"00 / 04","A BROWSER WITH ROOM",t)
        p=arrive(t,.06,1.1)
        for r in (126,165,217):
            d.arc((880-r,346-r,880+r,346+r),-70+18*t,30+210*p,fill="#29464d")
        mark(im, 880+42*(1-p), 352, 2.25, p, True)
        type_in(im, "Make", 92, 197, 123, t-.18, tracking=-9)
        type_in(im, "room.", 91, 309, 123, t-.35, tracking=-9, tone=ICE)
        metric(im, 97, 481, 40, arrive(t,.74,.7))
    elif i==1:
        chrome(im,"01 / 04","VERTICAL TABS  /  WORKSPACES",t)
        p=arrive(t,.13,1.1)
        screen(im,"studio",649+150*(1-p),155+41*(1-p),690,reveal=p,tilt=-6+2*p)
        d.line((555,299,730,299),fill="#5f8990")
        d.ellipse((725,295,733,303),fill=ICE)
        type_in(im,"Keep projects",81,222,75,t-.15,tracking=-4)
        type_in(im,"apart.",81,306,79,t-.31,tone=ICE,tracking=-5)
        type_in(im,"Switch context, not windows.",85,426,19,t-.65,tone="#a6bfc1",mono=True)
    elif i==2:
        chrome(im,"02 / 04","TWO PAGES  /  ONE WINDOW",t)
        p=arrive(t,.12,.9)
        screen(im,"split",390+89*(1-p),195-35*(1-p),819,reveal=p)
        line=round(815+80*(1-p))
        d.line((line,205,line,560),fill=ICE,width=2)
        d.rounded_rectangle((line-10,369,line+10,406),radius=8,fill="#c1eeeb")
        d.line((line-3,380,line-3,395),fill="#28464c")
        d.line((line+3,380,line+3,395),fill="#28464c")
        type_in(im,"Side by",76,221,79,t-.16,tracking=-4)
        type_in(im,"side.",76,310,79,t-.33,tracking=-4,tone=ICE)
        metric(im,80,461,34,arrive(t,.61,.8))
    elif i==3:
        chrome(im,"03 / 04","MARKDOWN NOTES  /  FOCUS TIMER",t)
        p=arrive(t,.08,.94)
        screen(im,"widgets",568-107*(1-p),145+83*(1-p),705,reveal=p,tilt=-3+3*p)
        type_in(im,"Find your",81,224,83,t-.14,tracking=-5)
        type_in(im,"focus.",80,317,87,t-.3,tracking=-5,tone=ICE)
        radius=34
        d.arc((86,435,86+radius*2,435+radius*2),-90,-90+350*p,fill="#568a91",width=2)
        type_in(im,"25",106,453,19,t-.37,tone=ICE,tracking=1,mono=True)
        type_in(im,"MIN / FOCUS",173,461,13,t-.54,tone="#a6bfc1",tracking=2,mono=True)
    else:
        chrome(im,"04 / 04","BUILT FOR THE WORK IN FRONT OF YOU",t)
        p=arrive(t,.04,1.05)
        mark(im,638,270,1.19,p)
        type_in(im,"Orla",646,376,105,t-.45,tracking=-6,center=True)
        type_in(im,"A BROWSER WITH ROOM.",645,514,15,t-.68,tone=ICE,center=True,mono=True,tracking=3)
    return im

CUTS = (0, 3.20, 6.40, 9.56, 12.32, DURATION)
def frame(t):
    i = next(j for j in range(4,-1,-1) if t>=CUTS[j])
    local = t-CUTS[i]
    im=scene(i,local)
    if i and local<.32:
        # A fast traveling matte, with an ice-colored edge on the cut.
        last=scene(i-1,CUTS[i]-CUTS[i-1])
        edge=round(ease(local/.32)*W)
        last.paste(im.crop((0,0,edge,H)),(0,0))
        ImageDraw.Draw(last).line((edge,0,edge,H),fill=ICE,width=2)
        im=last
    return im

def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y",*map(str,args)],check=True)

mp4 = OUT / "orla-reel.mp4"
cmd = ["ffmpeg","-v","error","-y","-f","rawvideo","-pixel_format","rgb24","-video_size",f"{W}x{H}",
       "-framerate",str(FPS),"-i","-","-an","-vf","format=yuv420p","-c:v","libx264",
       "-threads","2","-crf","21","-movflags","+faststart",str(mp4)]
with subprocess.Popen(cmd, stdin=subprocess.PIPE) as p:
    for f in range(FPS * DURATION):
        p.stdin.write(frame(f/FPS).tobytes())
    p.stdin.close()
    if p.wait():
        raise RuntimeError("MP4 encoding failed")
ffmpeg("-i",mp4,"-an","-c:v","libvpx-vp9","-crf",33,"-b:v",0,"-deadline","good","-cpu-used",4,
       "-threads",2,OUT/"orla-reel.webm")
frame(2.2).save(OUT/"orla-reel-poster.webp",quality=85,method=6)
