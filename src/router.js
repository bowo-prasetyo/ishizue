import { createRouter, createWebHashHistory } from 'vue-router'
import AnchorView from './views/AnchorView.vue'
import GroundView from './views/GroundView.vue'
import StonesView from './views/StonesView.vue'
import SupportView from './views/SupportView.vue'
import AboutView from './views/AboutView.vue'
import NotFoundView from './views/NotFoundView.vue'

// Hash history works on GitHub Pages without server-side rewrites.
export const routes = [
  { path: '/', component: AnchorView, meta: { title: 'anchor.title' } },
  { path: '/ground', component: GroundView, meta: { title: 'ground.title' } },
  { path: '/stones', component: StonesView, meta: { title: 'stones.title' } },
  { path: '/support', component: SupportView, meta: { title: 'support.title' } },
  { path: '/about', component: AboutView, meta: { title: 'about.title' } },
  { path: '/:pathMatch(.*)*', component: NotFoundView, meta: { title: 'notFound.title' } },
]

export function createAppRouter() {
  return createRouter({
    history: createWebHashHistory(),
    routes,
    scrollBehavior: () => ({ top: 0 }),
  })
}
