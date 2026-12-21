import Link from "next/link";
import { SELLER } from "@/lib/seller";
import styles from "./SiteFooter.module.css";

const TIKTOK = "https://www.tiktok.com/@lazocalendar";
const INSTAGRAM = "https://www.instagram.com/lazocalendar";

const svg = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <p className={styles.brand}><b>Lazo</b></p>
      <nav className={styles.legal} aria-label="Legal">
        <Link href="/terminos">Términos</Link>
        <Link href="/privacidad">Privacidad</Link>
      </nav>
      <div className={styles.contact}>
        <div className={styles.icons}>
        <a href={TIKTOK} target="_blank" rel="noopener noreferrer" aria-label="TikTok de Lazo" className={styles.icon}>
          <svg {...svg}><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.4 2.6 2.1 4.2 5 4.5" /></svg>
        </a>
        <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" aria-label="Instagram de Lazo" className={styles.icon}>
          <svg {...svg}><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.6" /><path d="M16.8 7.2h.01" /></svg>
        </a>
        </div>
        <a href={`mailto:${SELLER.email}`} className={styles.mail}>{SELLER.email}</a>
      </div>
    </footer>
  );
}
