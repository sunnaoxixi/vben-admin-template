export * from './echarts';
export { default as EchartsUI } from './echarts-ui.vue';
export * from './types';
export * from './use-echarts';

// 额外透出 EChartsOption，避免业务应用为了声明图表配置而直接依赖 echarts。
export type { EChartsOption } from 'echarts';
