# Web Antd 部署与 CI/CD 手册

本文记录 `apps/web-antd` 的生产镜像、GitHub Actions 发布流程，以及它与 `spring-boot-template` 后端共享的服务器发布机制。

## 1. 发布约定

| 项目           | 值                                       |
| -------------- | ---------------------------------------- |
| GitHub 仓库    | `sunnaoxixi/vben-admin-template`         |
| 默认与发布分支 | `main`                                   |
| 应用           | `apps/web-antd`                          |
| 工作流         | `.github/workflows/web-antd-ci-cd.yml`   |
| 容器仓库       | `ghcr.io/sunnaoxixi/vben-admin-template` |
| 生产端口       | 宿主机 `80` -> 容器 `8080`               |
| 健康检查       | `/healthz`                               |

Push 到 `main` 会在校验通过后直接部署，不设置人工审批。Pull Request 只执行校验，不触发生产部署。

```mermaid
flowchart LR
    P["push: main"] --> I["pnpm install --frozen-lockfile"]
    I --> T["web-antd typecheck"]
    T --> B["pnpm build:antd"]
    B --> D["Docker Buildx"]
    D --> G["GHCR digest"]
    G --> S["SSH deploy-service.sh"]
    S --> H["前后端健康检查"]
    H --> R["切换 current/previous"]
```

## 2. 构建与运行时

本地与 CI 使用：

- Node.js 24.16，版本来自 `.node-version`。
- pnpm 11.7.0。
- `pnpm-lock.yaml` frozen 安装。
- `pnpm -F @vben/web-antd typecheck`。
- `pnpm build:antd`。

生产镜像定义在 [`scripts/deploy/Dockerfile`](../scripts/deploy/Dockerfile)：

1. Node 镜像安装依赖并构建 `web-antd`。
2. 静态文件复制到 `nginxinc/nginx-unprivileged`。
3. Nginx 使用 UID `101`，监听 `8080`，不以 root 运行。
4. 容器根文件系统只读，临时目录由 Compose 提供 tmpfs。

生产环境变量位于 `apps/web-antd/.env.production`。API 使用相对路径 `/admin-api`，文件上传使用后端代理模式，因此同一镜像不绑定具体域名或服务器地址。

## 3. Nginx 路由

配置文件：[`scripts/deploy/nginx.conf`](../scripts/deploy/nginx.conf)。

| 路径 | 处理方式 |
| --- | --- |
| `/healthz` | Nginx 直接返回 `200 ok` |
| `/admin-api`、`/app-api` | 代理到 Compose 网络中的 `backend:48080` |
| `/infra/ws` | WebSocket 代理，不记录包含 token 的访问日志 |
| `/actuator`、OpenAPI、Swagger、Druid | 代理到后端 |
| 静态资源 | 7 天缓存 |
| `index.html`、运行时配置 | 禁止长期缓存 |
| 其他前端路由 | 回退到 `index.html` |

前端容器依赖后端健康。发布脚本在切换版本指针前会同时验证前端和后端，避免发布一个无法访问 API 的前端版本。

## 4. GitHub 配置

仓库需要名为 `production` 的 Environment。当前个人项目不设置审批规则。

Variables：

| 名称                 | 示例或说明                                           |
| -------------------- | ---------------------------------------------------- |
| `PROD_HOST`          | 服务器地址                                           |
| `PROD_PORT`          | `22`                                                 |
| `PROD_USER`          | `ubuntu`                                             |
| `PROD_DEPLOY_SCRIPT` | `/opt/spring-boot-template/shared/deploy-service.sh` |

Secrets：

| 名称                   | 说明                                      |
| ---------------------- | ----------------------------------------- |
| `PROD_SSH_PRIVATE_KEY` | 专用部署私钥                              |
| `PROD_SSH_KNOWN_HOSTS` | 已通过独立渠道核验指纹的 known-hosts 内容 |

GHCR 不需要长期 PAT。工作流使用当前运行的 `github.token` 推送 package，并只在部署命令执行期间通过标准输入传给服务器。服务器使用临时 `DOCKER_CONFIG` 登录，退出时删除。

## 5. CI/CD 执行过程

工作流文件：[`.github/workflows/web-antd-ci-cd.yml`](../.github/workflows/web-antd-ci-cd.yml)。

### Pull Request 到 main

1. Checkout 源码。
2. 安装指定 pnpm 和 Node.js。
3. `pnpm install --frozen-lockfile`。
4. `pnpm -F @vben/web-antd typecheck`。
5. `pnpm build:antd`。
6. 不登录 GHCR，不连接服务器。

### Push 到 main

1. 先通过同样的 typecheck 和构建验证。
2. 登录 GHCR。
3. Buildx 构建 `linux/amd64` 镜像，并使用 GitHub Actions cache。
4. 推送两个标签：`<commit-sha>` 和 `main`。
5. 使用构建输出的不可变 digest，而不是可移动标签进行部署。
6. 配置严格 host-key 校验的 SSH。
7. 通过标准输入发送短期 GHCR token，调用：

   ```text
   deploy-service.sh frontend <ghcr-digest> <source-sha> <github-actor>
   ```

8. 服务器只拉取并更新 `frontend` 服务。
9. 前后端都健康后，原子更新 `previous` 和 `current`。
10. 失败时恢复当前版本的前端镜像，不修改 `current`。

生产发布 concurrency 不允许互相取消，防止新的 push 中断正在执行的版本切换。

## 6. 服务器依赖

前端不单独维护 Compose。服务器运行文件、数据库、Redis、共享发布脚本和版本记录都由后端仓库的 `script/production` 管理。

后端主手册：

- GitHub：[后端部署与 CI/CD 运维手册](https://github.com/sunnaoxixi/spring-boot-template/blob/master/docs/deployment-and-cicd.md)
- 同级本地仓库：`../../spring-boot-template/docs/deployment-and-cicd.md`

部署前必须满足：

- `/opt/spring-boot-template/shared/deploy-service.sh` 存在且可执行。
- Compose 中 `frontend` 服务可以访问 `backend:48080`。
- 当前组合版本、MySQL 和 Redis 已由后端 Bootstrap 创建。
- 服务器可以访问 GHCR；私有 package 由工作流的短期 token 授权。

## 7. 验证发布

GitHub 侧：

```bash
gh run list \
  --repo sunnaoxixi/vben-admin-template \
  --workflow "Web Antd CI/CD"
gh run view <run-id> --log-failed
```

服务器侧：

```bash
curl -fsS http://127.0.0.1/healthz
curl -fsS http://127.0.0.1:48080/actuator/health

readlink -f /opt/spring-boot-template/current
grep -E '^(FRONTEND_IMAGE_REF|FRONTEND_SOURCE_SHA)=' \
  /opt/spring-boot-template/current/release.env

docker ps --format '{{.Names}} {{.Image}} {{.Status}}'
```

浏览器验证至少覆盖：登录、菜单加载、普通 API 请求、文件上传和 WebSocket 功能。

## 8. 回滚

`/opt/spring-boot-template/previous/release.env` 保存上一个健康组合版本。回退前端时读取其中的 `FRONTEND_IMAGE_REF` 和 `FRONTEND_SOURCE_SHA`，再调用统一发布脚本。

GHCR 回退需要短期 package read token：

```bash
printf '%s\n' "$GHCR_TOKEN" | \
  /opt/spring-boot-template/shared/deploy-service.sh \
    frontend \
    '<previous-frontend-digest>' \
    '<previous-frontend-source-sha>' \
    '<ghcr-user>'
```

发布脚本仍会执行健康检查和新的版本记录，不建议直接修改 Compose 或手工改 `current` 符号链接。

## 9. 常见故障

| 现象                 | 检查项                                         |
| -------------------- | ---------------------------------------------- |
| frozen install 失败  | `pnpm-lock.yaml` 是否与 `package.json` 同步    |
| typecheck/build 失败 | 先在本地运行工作流中的同一命令                 |
| GHCR push 失败       | workflow `packages: write` 权限和 package 状态 |
| SSH 失败             | Variables、私钥、known-hosts 指纹和云防火墙    |
| 拉取镜像失败         | GHCR token、服务器网络和 digest 格式           |
| 前端 unhealthy       | Nginx 日志、只读文件系统、`/healthz`           |
| 页面正常但 API 失败  | 后端健康状态、Compose DNS、Nginx 代理路径      |
| WebSocket 断开       | `/infra/ws` 路径、Upgrade 请求头和后端日志     |

## 10. 安全要求

- 不提交 `.env`、SSH 私钥、token 或服务器业务密钥。
- known-hosts 指纹必须通过云控制台等独立渠道验证。
- 生产镜像使用 digest 发布，避免 `main` 标签漂移造成不可追溯变更。
- WebSocket token 所在路径禁止访问日志。
- 数据库和 Redis 的端口开放策略由服务器和云防火墙维护，不由前端仓库管理。
