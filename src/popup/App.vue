<script setup>
import { extensionApi } from '../platform/extensionApi.js'
import { defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { POPUP_PORT_NAME } from '../utils/popupState.js'
import { createSeoSessionClient } from './seoSessionClient.js'
import { saveApiSettings } from './data/projectData.js'
import Layout from './components/Layout.vue'
import UnlockModal from './components/UnlockModal.vue'
import Intro from './views/Intro.vue'
import Site from './views/Site.vue'
import Projects from './views/Projects.vue'
import { connectBackgroundState } from './backgroundState.js'
import Preloader from './components/ui/Preloader.vue'
import NotificationHost from './components/ui/NotificationHost.vue'
import Notification from './components/ui/Notification.vue'
import Button from './components/ui/Button.vue'
import { useSetupState } from './setupState.js'
const Welcome = defineAsyncComponent(() => import('./views/Welcome.vue'))
const { settings: setupSettings, ready: setupReady, step: setupStep, error: setupError, retry: retrySetup } = useSetupState()
const Settings = defineAsyncComponent(() => import('./views/Settings.vue'))
const Tools = defineAsyncComponent(() => import('./views/Tools.vue'))
const Tickets = defineAsyncComponent(() => import('./views/Tickets.vue'))
const SeoPanel = defineAsyncComponent(() => import('./components/SeoPanel.vue'))
const seoTab = ref(null), seoTabReady = ref(false)
const seoSession = ref(null)
let tabRevision = 0

const view = ref('site')
const stateReady = ref(false)
const selectedProjectKey = ref('')
const selectedServiceId = ref('')
const search = ref('')
const settingsSection = ref('maintenance')
let statePort = null
let heartbeat
let disconnectState

const openCatalogue = () => {
  selectedProjectKey.value = ''
  selectedServiceId.value = ''
  view.value = 'projects'
}
watch(search, openCatalogue, { flush: 'sync' })
const openProject = key => {
  search.value = ''
  selectedServiceId.value = ''
  selectedProjectKey.value = key
  view.value = 'projects'
}

const openProtection = () => {
  settingsSection.value = 'security'
  view.value = 'settings'
}

const applySetupStep = step => saveApiSettings({ setupStep: step }).catch(reason => { setupError.value = reason.message })
const startWithoutSetup = () => applySetupStep('done')
const openSetup = () => applySetupStep('security')

const saveUiState = () => {
  if (!stateReady.value || !statePort) return
  statePort.postMessage({ type: 'state', state: { view: view.value, projectKey: selectedProjectKey.value, serviceId: selectedServiceId.value, seoTabId: seoTab.value?.id, seoUrl: seoTab.value?.url } })
}

watch(view, (value) => {
  if (value !== 'projects') { selectedProjectKey.value = ''; selectedServiceId.value = '' }
  const revision = ++tabRevision
  seoTabReady.value = false
  seoTab.value = null
  if (value === 'seo') extensionApi.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
    if (revision !== tabRevision) return
    seoTab.value = tab || null
    seoTabReady.value = true
  }).catch(() => { if (revision === tabRevision) seoTabReady.value = true })
}, { flush: 'sync' })
watch([view, selectedProjectKey, selectedServiceId, seoTab], saveUiState, { flush: 'sync' })

onMounted(() => {
  disconnectState = connectBackgroundState()
  statePort = extensionApi.runtime.connect({ name: POPUP_PORT_NAME })
  seoSession.value = createSeoSessionClient(statePort)
  statePort.onMessage.addListener(async (message) => {
    if (message?.type !== 'restore') return
    let restoredView = message.state.view
    if (restoredView === 'seo') {
      let tab
      try { [tab] = await extensionApi.tabs.query({ active: true, currentWindow: true }) }
      catch (error) { console.warn('[popup] restore SEO tab', error) }
      if (tab?.id !== message.state.seoTabId || tab?.url !== message.state.seoUrl) restoredView = 'site'
    }
    view.value = restoredView
    selectedProjectKey.value = message.state.projectKey
    selectedServiceId.value = message.state.serviceId || ''
    stateReady.value = true
    saveUiState()
  })
  statePort.onDisconnect.addListener(() => {
    clearInterval(heartbeat)
    seoSession.value?.dispose()
    statePort = null
    // Read lastError if the extension is reloaded while the popup is open.
    if (extensionApi.runtime.lastError) console.warn('[popup] session disconnected', extensionApi.runtime.lastError.message)
    stateReady.value = true
  })
  // MV3 workers need messages, not just an open port, to stay alive.
  heartbeat = setInterval(() => statePort?.postMessage({ type: 'ping' }), 20000)
})

onUnmounted(() => {
  disconnectState?.()
  clearInterval(heartbeat)
  seoSession.value?.dispose()
  statePort?.disconnect()
})
</script>
<template>
  <Intro v-if="setupReady && setupStep === 'intro'" @skip="startWithoutSetup" @setup="openSetup" />
  <Welcome v-else-if="setupReady && setupStep !== 'done'" :step="setupStep" :settings="setupSettings" @completed="openCatalogue" />
  <Layout v-else-if="stateReady && setupReady" v-model="view" v-model:search="search" @search="openCatalogue" @open-protection="openProtection">
    <Transition name="ui-view" mode="out-in"><div :key="view" class="flex flex-[1_0_auto] flex-col">
    <Site v-if="view === 'site'" @open-project="openProject" />
    <section v-if="view === 'seo'" class="flex flex-1 flex-col px-3"><SeoPanel v-if="seoTabReady" :tab="seoTab" :session="seoSession" /></section>
    <Projects v-if="view === 'projects'" v-model:search="search" v-model:selected-project-key="selectedProjectKey" v-model:selected-service-id="selectedServiceId" />
    <Settings v-if="view === 'settings'" v-model:section="settingsSection" />
    <Tools v-if="view === 'tools'" />
    <Tickets v-if="view === 'tickets'" />
    </div></Transition>
  </Layout>
  <div v-else><Preloader label="Загрузка расширения…" /><Button v-if="setupError" class="mx-4" @click="retrySetup">Повторить загрузку</Button></div>
  <Notification v-if="setupError" :text="setupError" />
  <UnlockModal />
  <NotificationHost />
</template>
