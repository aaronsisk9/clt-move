export const metadata = {
  title: "CLT Move · Sevierville to Charlotte",
  description: "Shared week-by-week tracker for Aaron and Alley's move from Sevierville, TN to Charlotte, NC.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Nunito+Sans:wght@400;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link rel="stylesheet" href="/css/styles.css" />
        <link
          rel="icon"
          href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%232f4a3a'/%3E%3Cpath d='M7 20 L16 8 L25 20' fill='none' stroke='%23f4efe4' stroke-width='2.4'/%3E%3Cpath d='M11 20 h10 v6 h-10z' fill='%23c45c26'/%3E%3C/svg%3E"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
