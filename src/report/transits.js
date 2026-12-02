export function qizhengTransitText(transits) {
  if (!transits) return null;
  const positions = ["木星", "土星"].map((name) => {
    const boundary = transits.signBoundaries?.[name];
    const warning = boundary?.nearBoundary ? `（临${boundary.adjacent}界，归属可能变化）` : "";
    return `${name}在${transits[name]}宫${warning}`;
  });
  const timestamp = [transits.date, transits.time].filter(Boolean).join(" ");
  return `北京时间 ${timestamp} 流曜，${positions.join("、")}。`;
}
