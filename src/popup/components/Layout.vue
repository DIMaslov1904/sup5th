<script setup>
import IconButton from './ui/IconButton.vue'
import Input from './ui/Input.vue'
import Button from './ui/Button.vue'
import Modal from './ui/Modal.vue'
import { securityStatus, refreshSecurityStatus, refreshJob } from '../backgroundState.js'
import { lockCredentialVault } from '../data/projectData.js'
import { ensureUnlocked } from '../unlockStore.js'
import { nextTick, onMounted, ref } from 'vue'
import { openTicket, searchTicketNumber } from '../../utils/ticketNavigation.js'
import Notification from './ui/Notification.vue'
const modelItemMenu = defineModel()
const search = defineModel('search', { type: String, default: '' })
const emit = defineEmits(['search', 'open-protection'])
const searchInput = ref(null), content = ref(null)
onMounted(async () => {
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
        await nextTick()
        searchInput.value?.$el?.focus()
    }
})
const locking = ref(false), lockError = ref(''), lockConfirmation = ref(false)
const openingTicket = ref(false), ticketError = ref('')
const pasteSearch = async event => {
    const number = searchTicketNumber(event.clipboardData?.getData('text/plain'))
    if (!number) return
    event.preventDefault()
    if (openingTicket.value) return
    openingTicket.value = true; ticketError.value = ''
    try { await openTicket(number) }
    catch (reason) { ticketError.value = reason.message || 'Не удалось открыть тикет' }
    finally { openingTicket.value = false }
}
const runVaultAction = async action => {
    locking.value = true
    lockError.value = ''
    try {
        await action()
        await refreshSecurityStatus()
    } catch (error) { lockError.value = error.message }
    finally { locking.value = false }
}
const toggleLock = () => {
    if (locking.value) return
    if (!securityStatus.value.enabled) {
        emit('open-protection')
        content.value?.scrollTo(0, 0)
        return
    }
    if (securityStatus.value.unlocked) {
        lockConfirmation.value = true
        return
    }
    return runVaultAction(() => ensureUnlocked(async () => {}, { refreshAfterUnlock: false }))
}
const confirmLock = () => {
    lockConfirmation.value = false
    if (!locking.value && securityStatus.value.enabled && securityStatus.value.unlocked) {
        return runVaultAction(lockCredentialVault)
    }
}
</script>
<template>
    <div
        class="ui-background flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden text-ui-text">
        <nav id="menu" aria-label="Основная навигация" class="z-10 mx-3 mt-2 mb-2.5 flex shrink-0 items-center gap-1 rounded-panel border border-ui-border bg-ui-panel/95 p-1 shadow-lg backdrop-blur-sm">
            <IconButton label="Сайт" @click="modelItemMenu = 'site'">
                <svg class="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z" />
                </svg>
            </IconButton>
            <button type="button" aria-label="SEO" title="SEO-анализ текущей страницы" @click="modelItemMenu = 'seo'"
                class="ui-icon-button w-auto px-2 text-xs font-semibold">SEO</button>
            <IconButton label="Инструменты" @click="modelItemMenu = 'tools'"><svg class="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6.5a5 5 0 0 0-6.1 6.1L3 18a2.1 2.1 0 0 0 3 3l5.4-5.4a5 5 0 0 0 6.1-6.1l-3 3-3-3Z"/></svg></IconButton>
            <label class="relative min-w-0 flex-1">
                <svg class="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ui-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
                    <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" />
                </svg>
                <Input ref="searchInput" v-model="search" type="search" aria-label="Поиск сервисов и проектов" placeholder="Поиск" autocomplete="off"
                    class="pr-2 pl-8 text-xs"
                    @click="emit('search')" @keydown.enter.prevent="emit('search')" @paste="pasteSearch" />
            </label>
            <IconButton label="Тикеты" @click="modelItemMenu = 'tickets'">
                <svg class="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M4 6h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4V7a1 1 0 0 1 1-1Z" />
                    <path d="M15 9h.01M15 12h.01M15 15h.01" />
                </svg>
            </IconButton>
            <IconButton :label="!securityStatus.enabled ? 'Защита выключена — настройки' : securityStatus.unlocked ? 'Заблокировать хранилище' : 'Разблокировать хранилище'" :disabled="!securityStatus.ready" :aria-disabled="locking || undefined" :class="securityStatus.enabled ? securityStatus.unlocked ? 'text-ui-success' : 'text-ui-warning' : 'text-ui-muted'" @click="toggleLock"><svg class="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path :d="securityStatus.enabled && !securityStatus.unlocked ? 'M8 10V6a4 4 0 0 1 8 0v4' : 'M16 10V6a4 4 0 0 0-8 0'"/><path d="M12 14v3"/></svg></IconButton>
            <IconButton label="Настройки" @click="modelItemMenu = 'settings'">
                <svg class="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="m9.5 3-.6 2.2-2 .9-2.1-.6-2.5 4.3 1.5 1.6v2.2l-1.5 1.6 2.5 4.3 2.1-.6 2 .9.6 2.2h5l.6-2.2 2-.9 2.1.6 2.5-4.3-1.5-1.6v-2.2l1.5-1.6-2.5-4.3-2.1.6-2-.9L14.5 3Z" /><circle cx="12" cy="12" r="3" />
                </svg>
            </IconButton>
        </nav>
        <div ref="content" class="app-scroll flex min-h-0 flex-1 flex-col overflow-y-auto" :class="modelItemMenu === 'seo' ? 'pb-0' : 'pb-6'">
            <p v-if="refreshJob.running" role="status" class="mx-4 mb-3 flex items-center gap-2 text-xs text-ui-accent"><span class="ui-loading" aria-hidden="true"></span>Загрузка данных: {{ refreshJob.completed }} / {{ refreshJob.total }}</p>
            <Notification v-if="lockError" :text="lockError" />
            <Notification v-if="ticketError" :text="ticketError" />
            <slot />
        </div>
        <Modal v-model:open="lockConfirmation" title="Заблокировать хранилище?">
            <p class="text-xs text-ui-muted">Чтобы снова просмотреть защищённые доступы, разблокируйте хранилище.</p>
            <div class="mt-4 flex justify-end gap-2">
                <Button variant="secondary" autofocus @click="lockConfirmation = false">Отмена</Button>
                <Button @click="confirmLock">Заблокировать</Button>
            </div>
        </Modal>
    </div>
</template>
