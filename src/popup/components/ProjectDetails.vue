<script setup>
import { extensionApi } from '../../platform/extensionApi.js'
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { loadProjectDetails, refreshSiteIcon } from '../data/projectData'
import { getAdminUrl, getCmsIconPath, getTicketUrl, projectKey } from '../../utils/projectUtils'
import { siteHref } from '../../utils/siteAddress.js'
import { displayUrl } from '../../utils/displayUrl.js'
import { iconOrigin } from '../../icons/iconPolicy.js'
import SiteIcon from './SiteIcon.vue'
import PipelineBadge from './PipelineBadge.vue'
import { pipelineBadgePreference } from '../pipelineBadgeState.js'
import ProjectAccessCard from './ProjectAccessCard.vue'
import FtpAccessCard from './FtpAccessCard.vue'
import Notification from './ui/Notification.vue'
import Button from './ui/Button.vue'
import IconButton from './ui/IconButton.vue'
import HeartIcon from './ui/HeartIcon.vue'
import { projectShortcuts, updateProjectShortcuts, recordProjectOpen } from '../projectShortcutsState.js'

const props = defineProps({ project: { type: Object, required: true } })
const accesses = ref([]), loading = ref(false), error = ref('')
const pinning = ref(false)
const refreshingIcon = ref(false), iconError = ref('')
const projectSite = computed(() => props.project.siteUrl || props.project.url)
const origin = computed(() => iconOrigin(projectSite.value))
watch(origin, () => { refreshingIcon.value = false; iconError.value = '' })
const refreshIcon = async () => {
    if (refreshingIcon.value) return
    const target = origin.value
    refreshingIcon.value = true; iconError.value = ''
    try { await refreshSiteIcon(target) }
    catch (reason) {
        if (origin.value !== target) return
        refreshingIcon.value = false
        iconError.value = reason.message
    }
}
const iconChanged = message => {
    if (!refreshingIcon.value || message.type !== 'icons:changed') return
    if (message.origin === origin.value && message.succeeded === false) iconError.value = 'Не удалось обновить иконку сайта.'
    if (message.origin === origin.value || message.cancelled || message.cleared) refreshingIcon.value = false
}
const key = computed(() => projectKey(props.project))
const pinned = computed(() => projectShortcuts.value.pinned.includes(key.value))
const togglePin = async () => {
    pinning.value = true
    try { await updateProjectShortcuts({ kind: 'pin', url: key.value, pinned: !pinned.value }) }
    catch (reason) { error.value = reason.message }
    finally { pinning.value = false }
}
watch(key, key => { recordProjectOpen(key).catch(reason => { error.value = reason.message }) }, { immediate: true })
const href = siteHref
const actions = computed(() => [
    { kind: 'admin', label: 'В админку', url: getAdminUrl(props.project) },
    { kind: 'manual', label: 'Инструкция', url: href(props.project.manual) },
    { kind: 'git', label: 'Git', url: href(props.project.git) },
    { kind: 'ticket', label: 'Создать тикет', url: getTicketUrl(props.project) }
])
const projectAccesses = computed(() => accesses.value.filter(access => access.hasLogin || access.hasPassword))
const ftpAccesses = computed(() => accesses.value.filter(access => access.ftpUrl || access.ftpHasLogin || access.ftpHasPassword))
let revision = 0
const reload = async () => {
    const current = ++revision
    accesses.value = []; loading.value = true; error.value = ''
    try { const details = await loadProjectDetails(key.value); if (current === revision) accesses.value = details.accesses }
    catch (reason) { if (current === revision) error.value = reason.message }
    finally { if (current === revision) loading.value = false }
}
watch(key, reload, { immediate: true })
const changed = changes => { if (changes.projectData || changes.credentialSecurity || changes.unlockedCredentialVaultKey) reload() }
onMounted(() => {
    extensionApi.storage.onChanged.addListener(changed)
    extensionApi.runtime.onMessage.addListener(iconChanged)
})
onUnmounted(() => {
    revision++
    extensionApi.storage.onChanged.removeListener(changed)
    extensionApi.runtime.onMessage.removeListener(iconChanged)
})
</script>
<template>
    <div class="grid min-w-0 grid-cols-1 gap-4 text-ui-text">
        <header class="flex min-w-0 items-center gap-3">
            <slot name="leading" />
            <div class="group relative shrink-0">
                <SiteIcon :url="projectSite" :name="project.name" large />
                <IconButton v-if="origin" :label="refreshingIcon ? 'Обновляем иконку сайта' : 'Обновить иконку сайта'" :aria-disabled="refreshingIcon"
                    class="absolute -top-1.5 -left-1.5 size-6 rounded-full border-ui-border bg-ui-panel shadow-sm transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                    :class="refreshingIcon ? 'opacity-100' : 'opacity-0'" @click="refreshIcon">
                    <svg class="size-3.5" :class="{'motion-safe:animate-spin': refreshingIcon}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M5.6 8a7 7 0 0 1 11.6-2.7L20 8M4 16l2.8 2.7A7 7 0 0 0 18.4 16" /></svg>
                </IconButton>
                <IconButton :label="pinned ? 'Убрать из избранного' : 'В избранное'" :aria-pressed="pinned" :disabled="pinning" class="absolute -right-1.5 -bottom-1.5 size-6 rounded-full border-ui-border bg-ui-panel shadow-sm transition-opacity group-hover:opacity-100 group-focus-within:opacity-100" :class="pinned ? 'text-ui-danger opacity-100' : 'opacity-0'" @click="togglePin"><HeartIcon class="size-3.5" :filled="pinned" /></IconButton>
            </div>
            <div class="min-w-0 flex-1">
                <h1 :title="project.name || displayUrl(project.url)" class="ui-title line-clamp-2 wrap-anywhere">{{ project.name || displayUrl(project.url) }}</h1>
                <a :href="href(projectSite)" :title="displayUrl(project.url)" target="_blank" rel="noreferrer" class="inline-block max-w-full truncate align-top text-xs text-ui-muted hover:text-ui-accent">{{ displayUrl(project.url) }}</a>
            </div>
            <PipelineBadge v-if="pipelineBadgePreference.enabled" :repository="project.git" />
        </header>
        <div class="grid grid-cols-4 gap-2">
            <a v-for="action in actions" :key="action.kind" :href="action.url || undefined" target="_blank" rel="noreferrer" :aria-disabled="!action.url" :tabindex="action.url ? undefined : -1"
                class="ui-action-tile"
                :class="action.url ? '' : 'pointer-events-none opacity-40'">
                <span v-if="action.kind === 'admin'" class="flex size-8 items-center justify-center rounded bg-white p-1"><img :src="getCmsIconPath(project.cms)" :alt="project.cms || 'CMS'" class="size-full object-contain" /></span>
                <svg v-else-if="action.kind === 'manual'" class="size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3h12l4 4v14H4Z M15 3v5h5 M8 12h8 M8 16h6" /></svg>
                <svg v-else-if="action.kind === 'git'" class="size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="5" r="2" /><circle cx="6" cy="19" r="2" /><circle cx="18" cy="6" r="2" /><path d="M6 7v10 M18 8v2c0 4-12 4-12 7" /></svg>
                <svg v-else class="size-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4Z M12 8v8 M9 12h6" /></svg>
                <span>{{ action.label }}</span>
            </a>
        </div>
        <div v-if="project.panelUrl">
            <Button :href="project.panelUrl" size="sm" variant="secondary">Открыть в панели ↗</Button>
        </div>
        <p v-if="loading && project.hasAccess" class="text-xs text-ui-muted">Загрузка доступов…</p>
        <section v-if="projectAccesses.length" class="grid gap-2">
            <h2 class="text-[13px] font-semibold">Доступы</h2>
            <ProjectAccessCard v-for="(access, index) in projectAccesses" :key="access.id" :access="access" :project="project" :index="index" />
        </section>
        <section v-if="ftpAccesses.length" class="grid gap-2">
            <h2 class="text-[13px] font-semibold">FTP доступы</h2>
            <FtpAccessCard v-for="access in ftpAccesses" :key="access.id" :access="access" :project-key="key" />
        </section>
        <Notification v-if="error" :text="error" />
        <Notification v-if="iconError" :text="iconError" />
    </div>
</template>
