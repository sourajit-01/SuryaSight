import Link from "next/link";
export default function NotFound(){return <main className="container method not-found"><p className="eyebrow">404 · Page not found</p><h1>We couldn’t find that page.</h1><p>Head back to the calculator to start a new comparison.</p><Link className="button" href="/calculator">Open calculator</Link></main>;}
