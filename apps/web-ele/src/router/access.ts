import type {
  AppRouteRecordRaw,
  ComponentRecordType,
  GenerateMenuAndRoutesOptions,
} from '@vben/types';

import { generateAccessible } from '@vben/access';
import { preferences } from '@vben/preferences';
import { useAccessStore } from '@vben/stores';
import { convertServerMenuToRouteRecordStringComponent } from '@vben/utils';

import { BasicLayout, IFrameView } from '#/layouts';

const forbiddenComponent = () => import('#/views/_core/fallback/forbidden.vue');
const retainedMenuPrefixes = ['/infra', '/system'];

function resolveMenuPath(path: string, parentPath: string) {
  if (path.startsWith('/')) {
    return path;
  }
  return `${parentPath.replace(/\/$/, '')}/${path}`.replaceAll(/\/+/g, '/');
}

function normalizePageComponentPath(path: string) {
  const [componentPath = ''] = path.split('?');
  return componentPath
    .replace(/^(\.\/|\.\.\/)+/, '')
    .replace(/^views\//, '')
    .replace(/\.vue$/, '');
}

function filterRetainedMenus(
  menus: AppRouteRecordRaw[],
  validPageComponents: Set<string>,
  parentPath = '',
  parentRetained = false,
): AppRouteRecordRaw[] {
  return menus.flatMap((menu) => {
    const fullPath = resolveMenuPath(String(menu.path ?? ''), parentPath);
    const retained =
      parentRetained ||
      retainedMenuPrefixes.some(
        (prefix) => fullPath === prefix || fullPath.startsWith(`${prefix}/`),
      );
    const children = filterRetainedMenus(
      menu.children ?? [],
      validPageComponents,
      fullPath,
      retained,
    );
    const componentPath = normalizePageComponentPath(
      String(menu.component ?? ''),
    );
    const hasPageComponent = validPageComponents.has(componentPath);

    if (!retained || (children.length === 0 && !hasPageComponent)) {
      return [];
    }

    const filteredMenu = { ...menu };
    delete filteredMenu.children;
    if (children.length > 0) {
      filteredMenu.children = children;
    }
    return [filteredMenu];
  });
}

async function generateAccess(options: GenerateMenuAndRoutesOptions) {
  const pageMap: ComponentRecordType = import.meta.glob('../views/**/*.vue');
  const validPageComponents = new Set(
    Object.keys(pageMap).map((path) => normalizePageComponentPath(path)),
  );
  const accessStore = useAccessStore();

  const layoutMap: ComponentRecordType = {
    BasicLayout,
    IFrameView,
  };

  return await generateAccessible(preferences.app.accessMode, {
    ...options,
    fetchMenuListAsync: async () => {
      // 由于 yudao 通过 accessStore 读取，所以不在进行 message.loading 提示
      // 补充说明：accessStore.accessMenus 一开始是 AppRouteRecordRaw 类型（后端加载），后面被赋值成 MenuRecordRaw 类型（前端转换）
      const accessMenus = accessStore.accessMenus as AppRouteRecordRaw[];
      return convertServerMenuToRouteRecordStringComponent(
        filterRetainedMenus(accessMenus, validPageComponents),
      );
    },
    // 可以指定没有权限跳转403页面
    forbiddenComponent,
    // 如果 route.meta.menuVisibleWithForbidden = true
    layoutMap,
    pageMap,
  });
}

export { generateAccess };
