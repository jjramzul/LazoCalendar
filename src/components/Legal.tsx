import Link from "next/link";
import type { ReactNode } from "react";
import crear from "./Crear.module.css";
import styles from "./Legal.module.css";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className={crear.page} data-bg="dark">
      <div className={crear.top}>
        <Link href="/" className={crear.round} aria-label="Volver al inicio">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <span className={crear.pill}>Lazo</span>
        <span style={{ width: 44 }} />
      </div>
      <h1 className={crear.h1}>{title}</h1>
      <p className={styles.updated}>Última actualización: {updated}</p>
      <article className={styles.doc}>{children}</article>
      <nav className={styles.nav} aria-label="Documentos legales">
        <Link href="/privacidad">Privacidad</Link>
        <Link href="/terminos">Términos</Link>
      </nav>
    </main>
  );
}

