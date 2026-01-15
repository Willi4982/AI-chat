import './globals.css';

export const metadata = {
  title: 'AI Chat',
  description: 'AI chat with threads, tools, and spreadsheets.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main>{children}</main>
      </body>
    </html>
  );
}
