import type { Metadata } from 'next';
import './globals.css';
import './two-card.css';
export const metadata:Metadata={title:'Trump that Quote',icons:{icon:'/icon.svg',apple:'/apple-icon.png'},description:'Draw two cards. Choose your worst quote to win'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
