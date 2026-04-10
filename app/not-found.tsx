import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="shell">
      <section className="surface center-panel">
        <p className="eyebrow">404</p>
        <h1>页面不存在</h1>
        <p className="hero-text">当前骨架只提供 `demo` 项目和对应预览页。</p>
        <Link className="button button-primary" href="/">
          返回首页
        </Link>
      </section>
    </main>
  );
}
