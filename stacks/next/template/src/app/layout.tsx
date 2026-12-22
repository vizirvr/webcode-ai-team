import type { Metadata } from 'next';
export const metadata:Metadata={title:'WebCode application',description:'Replace with customer content'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ru"><body>{children}</body></html>;}
