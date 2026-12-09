const phase=(p:number)=>p-Math.floor(p);

export function bindOrbitalInput(root:HTMLElement, stops:readonly number[], skip:()=>void){
  let destination=0,startY=0,startX=0,previousY=0,swiping=false,tracked=false;
  const dialog=root.querySelector('dialog');
  const enabled=()=>root.dataset.enhanced==='true'&&!dialog?.open;
  function move(delta:number){
    if(!enabled())return;
    skip();
    destination+=delta;
  }
  function step(dir:number){
    if(!enabled())return;
    skip();
    const cursor=phase(destination),lap=Math.floor(destination);
    if(dir>0){
      const next=stops.find(index=>index>cursor+.016);
      destination=next===undefined?lap+1:lap+next;
    }else{
      const prev=[...stops].reverse().find(index=>index<cursor-.016);
      destination=prev===undefined?lap-1+stops[stops.length-1]:lap+prev;
    }
  }
  function restart(){
    destination=0;
  }
  function home(){
    if(!enabled())return;
    skip();
    destination=Math.round(destination);
  }
  function wheel(e:WheelEvent){
    if(!enabled()||e.ctrlKey||Math.abs(e.deltaY)<Math.abs(e.deltaX))return;
    e.preventDefault();
    const units=e.deltaMode===1?e.deltaY*16:e.deltaMode===2?e.deltaY*innerHeight:e.deltaY;
    move(Math.max(-240,Math.min(units,240))/Math.max(3700,innerHeight*6.7));
  }
  function key(e:KeyboardEvent){
    if(!enabled()||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const target=e.target;
    if(target instanceof Element&&target.closest('a,button,input,textarea,select,summary,[contenteditable]'))return;
    if(['ArrowDown','ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();step(1);}
    if(['ArrowUp','ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();step(-1);}
    if(e.key==='Home'){e.preventDefault();home();}
  }
  function touchStart(e:TouchEvent){
    tracked=false;swiping=false;
    if(!enabled()||e.touches.length!==1)return;
    if(e.target instanceof Element&&e.target.closest('a,button,summary,dialog'))return;
    tracked=true;startY=previousY=e.touches[0].clientY;startX=e.touches[0].clientX;
  }
  function touchMove(e:TouchEvent){
    if(!enabled()||!tracked||e.touches.length!==1)return;
    const {clientX,clientY}=e.touches[0];
    if(!swiping){
      if(Math.abs(clientY-startY)<7||Math.abs(clientY-startY)<Math.abs(clientX-startX))return;
      swiping=true;
    }
    if(e.cancelable)e.preventDefault();
    move((previousY-clientY)/Math.max(2600,innerHeight*3.65));previousY=clientY;
  }
  function touchEnd(){swiping=false;tracked=false;}
  root.addEventListener('wheel',wheel,{passive:false});
  root.addEventListener('touchstart',touchStart,{passive:true});
  root.addEventListener('touchmove',touchMove,{passive:false});
  root.addEventListener('touchend',touchEnd,{passive:true});
  root.addEventListener('touchcancel',touchEnd,{passive:true});
  window.addEventListener('keydown',key);
  return {
    target:()=>destination,step,home,restart,phase,
    dispose(){
      root.removeEventListener('wheel',wheel);root.removeEventListener('touchstart',touchStart);
      root.removeEventListener('touchmove',touchMove);root.removeEventListener('touchend',touchEnd);
      root.removeEventListener('touchcancel',touchEnd);window.removeEventListener('keydown',key);
    }
  };
}
