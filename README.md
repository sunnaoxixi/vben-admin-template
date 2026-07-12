# Vben Admin Template

基于 Vue 3、TypeScript、Vite 和 Vben Admin 5 构建的中后台项目脚手架。

## 环境要求

- Node.js 24.16（见 `.node-version`）
- pnpm 11.7.0

## 安装依赖

```bash
pnpm install
```

## 本地开发

```bash
# 交互式选择应用
pnpm dev

# 启动指定应用
pnpm dev:antd
pnpm dev:antdv-next
pnpm dev:ele
pnpm dev:naive
pnpm dev:tdesign
```

## 构建与检查

```bash
pnpm build
pnpm test:unit
pnpm lint
pnpm check
```

## 项目结构

- `apps/web-*`：不同 UI 组件库对应的 Vite 应用
- `packages/`：共享运行时代码、组件和工具
- `internal/`：构建、Lint 和 TypeScript 配置
- `docs/`：VitePress 文档
- `scripts/`：仓库维护脚本

## 部署与 CI/CD

`web-antd` 的生产镜像、GitHub Actions、服务器发布、验证和回滚流程见 [部署与 CI/CD 手册](./docs/deployment-and-cicd.md)。

## 开源协议

[MIT](./LICENSE)
