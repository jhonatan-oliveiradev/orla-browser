export const legalController = 'Jhonatan Roberto de Oliveira';
export const legalContact = 'https://enex.studio/contato';

export const legalPages = {
  privacy: {
    href: '/privacy', label: 'Privacy', title: 'Privacy policy',
    intro: 'This policy covers the Orla Windows preview and the Orla product website. It does not cover services or websites you open in the browser.',
    sections: [
      ['Data on your device', 'Orla stores browser preferences, bookmarks, browsing history, downloads history, workspace tabs, saved sessions and notes on your device. The Microsoft Edge WebView2 Runtime also manages site data such as cookies and cache. Exported sessions, screenshots and downloads are saved to locations on your device.'],
      ['When data leaves your device', 'When you open a site, that site receives your requests, including the network information needed to respond and any information you submit to it. Searches go to the search provider you use. These services have their own policies. The search provider processes the terms you submit under its own policy.'],
      ['Microsoft Edge WebView2 and SmartScreen', 'Orla uses the Microsoft Edge WebView2 Runtime to display sites. WebView2 sends diagnostic data to Microsoft; optional diagnostics follow Windows Settings → Privacy & security → Diagnostics & feedback. Orla uses Microsoft Defender SmartScreen through WebView2. To check for unsafe web content, SmartScreen collects and sends information to Microsoft as described in Microsoft’s Privacy Statement and the Microsoft Edge privacy documentation linked below.'],
      ['Private browsing', 'A private window uses a separate browsing session. It does not hide your activity from websites, your network operator or your internet provider. Files you save or download can remain on your device.'],
      ['Orla website and support', 'When you visit the Orla product website, its hosting infrastructure processes technical request data, such as your IP address, to deliver the page. Data you submit through a support channel is separate from your local browser data. If you contact us, we use the information you send to answer and follow up. Do not include passwords, API keys or private browsing records in a support request.'],
      ['Your choices and rights', 'You can delete browsing history from the Retomar panel and remove files you exported or downloaded. For questions about this policy or to request access, correction or deletion of personal data handled through Orla, use the contact link below. Your rights depend on the applicable law.'],
    ],
  },
  terms: {
    href: '/terms', label: 'Terms', title: 'Terms of use',
    intro: 'These terms cover the Orla product website and the Windows preview offered by NX Studio.',
    sections: [
      ['Using the preview', 'Orla is a pre-release browser. It may change, contain bugs or be unavailable. Keep a separate copy of important data and use a browser you already trust for sensitive activity while Orla is in preview.'],
      ['Acceptable use', 'Use Orla lawfully and respect the rights of others. Do not use the Orla website to disrupt its operation, distribute malware or gain unauthorized access to systems or accounts.'],
      ['Other services', 'Sites, search providers, downloads and extensions you choose have their own terms and privacy practices. Review them before granting access or providing information.'],
      ['Microsoft Store', 'If you obtain Orla from the Microsoft Store, the applicable Store terms also apply. Nothing on this page limits rights you have under mandatory consumer law.'],
    ],
  },
  cookies: {
    href: '/cookies', label: 'Cookies', title: 'Cookies and site storage',
    intro: 'Cookies set by websites you open in Orla are separate from the storage used by the Orla product website.',
    sections: [
      ['Orla product website', 'Some interactive demos and archived experiences use browser session storage to remember whether an opening animation has run during the current tab session. Session storage is not a cookie. You can remove this information through your browser’s site-data controls.'],
      ['Websites visited in Orla', 'Sites can use cookies and other storage for sign-in, preferences and other purposes described in their own policies. Your choice to visit those sites does not make their cookies part of the Orla website.'],
      ['Private windows', 'Private browsing separates the session’s site data from regular browsing. It does not prevent sites from using cookies during that session or from receiving the information you submit to them.'],
    ],
  },
} as const;

export type LegalPageId = keyof typeof legalPages;
