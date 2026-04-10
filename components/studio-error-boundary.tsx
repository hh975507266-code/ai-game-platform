"use client";

import { Component, type ReactNode } from "react";
import { STUDIO_STORAGE_KEY } from "@/lib/studio-defaults";

type StudioErrorBoundaryProps = {
  children: ReactNode;
};

type StudioErrorBoundaryState = {
  hasError: boolean;
};

export class StudioErrorBoundary extends Component<
  StudioErrorBoundaryProps,
  StudioErrorBoundaryState
> {
  state: StudioErrorBoundaryState = {
    hasError: false
  };

  static getDerivedStateFromError() {
    return {
      hasError: true
    };
  }

  componentDidCatch(error: unknown) {
    console.error("Studio runtime error:", error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="studio-page studio-crash-shell">
        <section className="studio-panel studio-crash-panel">
          <p className="section-kicker">Runtime Recovery</p>
          <h1>页面运行时出错了</h1>
          <p className="hero-text">
            已经拦截这次客户端异常。你可以直接刷新，或者清空本机缓存后恢复到默认配置。
          </p>
          <div className="actions">
            <button
              className="button button-primary"
              onClick={() => {
                window.location.reload();
              }}
              type="button"
            >
              刷新页面
            </button>
            <button
              className="button button-secondary"
              onClick={() => {
                window.localStorage.removeItem(STUDIO_STORAGE_KEY);
                window.location.reload();
              }}
              type="button"
            >
              清空缓存并重载
            </button>
          </div>
        </section>
      </main>
    );
  }
}
