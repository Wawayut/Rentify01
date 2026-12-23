import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import Dashboard from './views/Dashboard.vue'
import Records from './views/Records.vue'
import Reports from './views/Reports.vue'
import Notifications from './views/Notifications.vue'
import './style.css'
const router = createRouter({history:createWebHistory(),routes:[
  {path:'/',component:Dashboard},
  ...['properties','units','tenants','leases','invoices','payments'].map(name=>({path:'/'+name,component:Records,props:{resource:name}})),
  {path:'/summary',component:Reports,props:{summary:true}},
  {path:'/reports',component:Reports},
  {path:'/notifications',component:Notifications},
  {path:'/:pathMatch(.*)*',redirect:'/'}
]})
createApp(App).use(createPinia()).use(router).mount('#app')
