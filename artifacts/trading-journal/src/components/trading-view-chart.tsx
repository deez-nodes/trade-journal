import { useEffect, useRef } from "react";

/**
 * TradingView Advanced Chart via the official external-embedding script
 * (the widgetsnippet iframe URL this replaces returns 404).
 */
export function TradingViewChart({
  symbol,
  interval = "D",
}: {
  symbol: string;
  interval?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const widgetDiv = document.createElement("div");
    widgetDiv.style.height = "100%";
    widgetDiv.style.width = "100%";
    container.appendChild(widgetDiv);

    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.async = true;
    script.textContent = JSON.stringify({
      autosize: true,
      symbol,
      interval,
      timezone: "America/New_York",
      theme: "dark",
      style: "1",
      locale: "en",
      backgroundColor: "rgba(13, 17, 23, 1)",
      hide_side_toolbar: false,
      allow_symbol_change: true,
      calendar: false,
      support_host: "https://www.tradingview.com",
    });
    container.appendChild(script);

    return () => {
      container.replaceChildren();
    };
  }, [symbol, interval]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}
