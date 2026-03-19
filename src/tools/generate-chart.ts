/**
 * generate_chart — Build chart-ready Vega-Lite specifications.
 *
 * Produces JSON specs that can be rendered by any Vega-Lite compatible frontend.
 */

import { z } from "zod";

export const generateChartSchema = z.object({
  chartType: z
    .enum(["bar", "line", "scatter", "boxplot", "area"])
    .describe("Type of chart to generate"),
  title: z.string().describe("Chart title"),
  data: z
    .array(z.record(z.unknown()))
    .describe("Array of data objects for the chart"),
  xField: z.string().describe("Field name for the x-axis"),
  yField: z.string().describe("Field name for the y-axis"),
  xTitle: z.string().optional().describe("X-axis label"),
  yTitle: z.string().optional().describe("Y-axis label"),
  colorField: z.string().optional().describe("Field for color encoding (for grouping)"),
  width: z.number().optional().default(600).describe("Chart width"),
  height: z.number().optional().default(400).describe("Chart height"),
});

export type GenerateChartInput = z.infer<typeof generateChartSchema>;

export function generateChart(input: GenerateChartInput) {
  const { chartType, title, data, xField, yField, xTitle, yTitle, colorField, width, height } =
    input;

  const markMap: Record<string, unknown> = {
    bar: { type: "bar", tooltip: true },
    line: { type: "line", point: true, tooltip: true },
    scatter: { type: "circle", tooltip: true },
    boxplot: { type: "boxplot", tooltip: true },
    area: { type: "area", line: true, opacity: 0.6, tooltip: true },
  };

  const xEncoding: Record<string, unknown> = {
    field: xField,
    title: xTitle || xField,
  };

  // Auto-detect x-axis type
  if (data.length > 0) {
    const sample = data[0][xField];
    if (typeof sample === "string" && sample.match(/^\d{4}-\d{2}/)) {
      xEncoding["type"] = "temporal";
    } else if (typeof sample === "number") {
      xEncoding["type"] = "quantitative";
    } else {
      xEncoding["type"] = "nominal";
    }
  }

  const yEncoding: Record<string, unknown> = {
    field: yField,
    type: "quantitative",
    title: yTitle || yField,
  };

  const encoding: Record<string, unknown> = {
    x: xEncoding,
    y: yEncoding,
  };

  if (colorField) {
    encoding["color"] = {
      field: colorField,
      type: "nominal",
      title: colorField,
    };
  }

  const vegaLiteSpec = {
    $schema: "https://vega.github.io/schema/vega-lite/v5.json",
    title: {
      text: title,
      fontSize: 16,
      anchor: "start" as const,
    },
    width: width || 600,
    height: height || 400,
    data: { values: data },
    mark: markMap[chartType] || markMap["bar"],
    encoding,
    config: {
      font: "Inter, system-ui, sans-serif",
      axis: {
        labelFontSize: 12,
        titleFontSize: 13,
      },
      view: {
        stroke: null,
      },
    },
  };

  return {
    vegaLiteSpec,
    chartType,
    dataPointCount: data.length,
  };
}
