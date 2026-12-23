import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api, errorMessage } from './api'
import type { Resource, Summary } from './types'
export const useRentalStore = defineStore('rentals',() => {
  const records = ref<Record<string,any[]>>({})
  const summary = ref<Summary|null>(null)
  const notifications = ref<any[]>([])
  const error = ref('')
  const loading = ref(false)
  async function load(resource:Resource) {
    try { records.value[resource] = (await api.get('/'+resource)).data; error.value = '' }
    catch(e) { error.value = errorMessage(e); throw e }
  }
  async function dashboard(month?:string) {
    loading.value = true
    try { summary.value = (await api.get('/dashboard/summary',{params:{month}})).data; error.value = '' }
    catch(e) { error.value = errorMessage(e) }
    finally { loading.value = false }
  }
  async function save(resource:Resource, data:any, id?:string) {
    if (id) await api.patch('/'+resource+'/'+id,data)
    else await api.post('/'+resource,data)
    await load(resource)
  }
  async function archive(resource:Resource,id:string) { await api.delete('/'+resource+'/'+id); await load(resource) }
  async function loadNotifications() { notifications.value = (await api.get('/notifications')).data }
  async function read(id?:string) { await api.patch(id ? '/notifications/'+id+'/read' : '/notifications/read-all'); await loadNotifications() }
  return {records,summary,notifications,error,loading,load,dashboard,save,archive,loadNotifications,read}
})
