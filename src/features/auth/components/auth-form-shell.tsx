import { Activity, ArrowLeft, EyeOff, RotateCcw, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./auth.module.css";
type AuthFormShellProps = {
  title: string;
  description: string;
  children: ReactNode;
  footerText: string;
  footerHref: string;
  footerLinkText: string;
};
/** Facts a demo visitor needs before signing in. */
const demoFacts = [
  {
    icon: RotateCcw,
    title: "매일 04:00에 처음 상태로",
    text: "공용 데모 데이터는 매일 새벽 초기화됩니다. 마음껏 눌러 보세요.",
  },
  {
    icon: Sparkles,
    title: "규칙 기반 AI 데모 모드",
    text: "외부 언어 모델 대신 정해진 규칙으로 분석해, 같은 문의에는 같은 결과가 나옵니다.",
  },
  {
    icon: EyeOff,
    title: "고객에게는 답장만",
    text: "AI 분석과 내부 메모는 고객 계정에서 보이지 않습니다.",
  },
];
export function AuthFormShell({
  title,
  description,
  children,
  footerText,
  footerHref,
  footerLinkText,
}: AuthFormShellProps) {
  return (
    <main className={styles.page}>
      <aside className={styles.story} aria-label="SupportFlow 소개">
        <Link href="/" className={styles.brand} aria-label="SupportFlow 홈">
          <span>
            <Activity size={20} aria-hidden="true" />
          </span>
          SupportFlow
        </Link>
        <div className={styles.storyContent}>
          <h2>
            AI는 <span className={styles.underlineDraft}>초안</span>을 쓰고,
            <br />
            답장은 <span className={styles.underlineHuman}>사람</span>이 보냅니다.
          </h2>
          <p>
            점선은 아직 아무도 확인하지 않은 AI 제안,
            <br />
            실선은 상담원이 확정한 값입니다.
          </p>
          <div className={styles.journey}>
            {demoFacts.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <span>
                  <Icon size={18} aria-hidden="true" />
                </span>
                <p>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </p>
              </div>
            ))}
          </div>
        </div>
      </aside>
      <section className={styles.formSide} aria-labelledby="auth-title">
        <Link href="/" className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          홈으로 돌아가기
        </Link>
        <div className={styles.formContainer}>
          <div className={styles.formHeading}>
            <h1 id="auth-title">{title}</h1>
            <p className={styles.description}>{description}</p>
          </div>
          {children}
          <p className={styles.footerLink}>
            {footerText} <Link href={footerHref}>{footerLinkText}</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
