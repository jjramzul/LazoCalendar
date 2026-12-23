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
      <div className={styles.nativity} role="img" aria-label="Dibujo de una sola línea: María, el niño Jesús en el pesebre bajo la estrella, y José con su bastón">
        <i aria-hidden="true" />
        <svg viewBox="0 0 240 64" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path vectorEffect="non-scaling-stroke" d="M0 58H16C22 58 24 48 30 42C32 38 30 32 33 26C36 18 44 18 47 25C49 30 46 35 43 38C49 42 57 44 63 46C65 50 67 56 68 58H80L84 49H91C91 43 94 40 98 40V27L101 22L107 21L103 16L104 10L98 13L92 10L93 16L89 21L95 22L98 27V40C102 40 105 43 105 49H112L116 58H138C144 58 147 48 152 40C151 35 150 30 153 25C156 18 164 18 167 24C169 29 166 34 164 38C170 44 174 52 176 58H186V16C186 8 195 8 195 14C195 8 186 8 186 16V58H240" />
        </svg>
        <i aria-hidden="true" />
      </div>
    </footer>
  );
}
