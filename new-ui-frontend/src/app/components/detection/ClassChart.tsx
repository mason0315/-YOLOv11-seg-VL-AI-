import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export function ClassChart({
  classDistribution,
  colors,
}: {
  classDistribution: Record<string, number> | undefined;
  colors: Record<string, string>;
}) {
  if (!classDistribution || Object.keys(classDistribution).length === 0)
    return null;

  const data = Object.entries(classDistribution).map(([name, count]) => ({
    name,
    count,
    fill: colors[name] || "#6366f1",
  }));

  return (
    <div className="panel rounded-lg p-4">
      <h4 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">
        类别分布
      </h4>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ left: 80, right: 20, top: 4, bottom: 4 }}
          >
            <XAxis
              type="number"
              stroke="#71717a"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              stroke="#a1a1aa"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                background: "#18181B",
                border: "1px solid #27272a",
                borderRadius: "8px",
              }}
              itemStyle={{ color: "#e4e4e7" }}
            />
            <Bar dataKey="count" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
