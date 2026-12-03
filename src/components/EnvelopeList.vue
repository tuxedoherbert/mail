<!--
  - SPDX-FileCopyrightText: 2018 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->
<template>
	<div :class="{ 'mail-table': tableView, 'mail-table-rows': tableView && rowSeparators, 'mail-table-columns': tableView && columnSeparators }" :style="tableView ? tableStyle : null">
		<transition name="multiselect-header">
			<div v-if="selectMode" key="multiselect-header" class="multiselect-header">
				<div class="action-buttons">
					<NcButton
						v-if="isAtLeastOneSelectedUnread"
						variant="tertiary"
						:title="n('mail', 'Mark {number} read', 'Mark {number} read', selection.length, { number: selection.length })"
						@click.prevent="markSelectedRead">
						<EmailRead :size="20" />
					</NcButton>

					<NcButton
						v-if="isAtLeastOneSelectedRead"
						variant="tertiary"
						:title="n('mail', 'Mark {number} unread', 'Mark {number} unread', selection.length, { number: selection.length })"
						@click.prevent="markSelectedUnread">
						<EmailUnread :size="20" />
					</NcButton>

					<NcButton
						v-if="isAtLeastOneSelectedUnimportant"
						variant="tertiary"
						:title="n('mail', 'Mark {number} as important', 'Mark {number} as important', selection.length, { number: selection.length })"
						@click.prevent="markSelectionImportant">
						<ImportantIcon :size="20" />
					</NcButton>

					<NcButton
						v-if="isAtLeastOneSelectedImportant"
						variant="tertiary"
						:title="n('mail', 'Mark {number} as unimportant', 'Mark {number} as unimportant', selection.length, { number: selection.length })"
						@click.prevent="markSelectionUnimportant">
						<ImportantOutlineIcon :size="20" />
					</NcButton>

					<NcButton
						v-if="isAtLeastOneSelectedFavorite"
						variant="tertiary"
						:title="n('mail', 'Unfavorite {number}', 'Unfavorite {number}', selection.length, { number: selection.length })"
						@click.prevent="unfavoriteAll">
						<IconUnFavorite :size="20" />
					</NcButton>

					<NcButton
						v-if="isAtLeastOneSelectedUnFavorite"
						variant="tertiary"
						:title="n('mail', 'Favorite {number}', 'Favorite {number}', selection.length, { number: selection.length })"
						@click.prevent="favoriteAll">
						<IconFavorite :size="20" />
					</NcButton>

					<NcButton
						variant="tertiary"
						:title="n('mail', 'Unselect {number}', 'Unselect {number}', selection.length, { number: selection.length })"
						:close-after-click="true"
						@click.prevent="unselectAll">
						<IconSelect :size="20" />
					</NcButton>
					<NcButton
						variant="tertiary"
						:title="n(
							'mail',
							'Delete {number} thread',
							'Delete {number} threads',
							selection.length,
							{ number: selection.length },
						)"
						:close-after-click="true"
						@click.prevent="deleteAllSelected">
						<IconDelete :size="20" />
					</NcButton>
				</div>

				<NcActions class="app-content-list-item-menu" menu-align="right">
					<NcActionButton
						v-if="isAtLeastOneSelectedNotJunk"
						@click.prevent="markSelectionJunk">
						<template #icon>
							<AlertOctagonIcon :size="20" />
						</template>
						{{ n('mail', 'Mark {number} as spam', 'Mark {number} as spam', selection.length, { number: selection.length }) }}
					</NcActionButton>
					<NcActionButton
						v-if="isAtLeastOneSelectedJunk"
						@click.prevent="markSelectionNotJunk">
						<template #icon>
							<AlertOctagonIcon :size="20" />
						</template>
						{{ n('mail', 'Mark {number} as not spam', 'Mark {number} as not spam', selection.length, { number: selection.length }) }}
					</NcActionButton>
					<NcActionButton :close-after-click="true" @click.prevent="onOpenTagModal">
						<template #icon>
							<TagIcon :size="20" />
						</template>
						{{ n('mail', 'Edit tags for {number}', 'Edit tags for {number}', selection.length, { number: selection.length }) }}
					</NcActionButton>
					<NcActionButton v-if="!account.isUnified" :close-after-click="true" @click.prevent="onOpenMoveModal">
						<template #icon>
							<OpenInNewIcon :size="20" />
						</template>
						{{ n('mail', 'Move {number} thread', 'Move {number} threads', selection.length, { number: selection.length }) }}
					</NcActionButton>
					<NcActionButton :close-after-click="true" @click.prevent="forwardSelectedAsAttachment">
						<template #icon>
							<ShareIcon :size="20" />
						</template>
						{{ n('mail', 'Forward {number} as attachment', 'Forward {number} as attachment', selection.length, { number: selection.length }) }}
					</NcActionButton>
				</NcActions>
			</div>
		</transition>

		<div v-if="tableView" class="mail-table-header">
			<template v-for="(column, index) in columnOrder" :key="column">
				<span class="mail-table-heading"
					:class="{ 'mail-table-drop': dropColumn === column && dragColumn !== column }"
					:style="{ gridColumn: index + 1, gridRow: 1 }"
					draggable="true" tabindex="0"
					@dragstart="startColumnDrag(column, $event)"
					@dragover.prevent="dropColumn = column"
					@drop.prevent="finishColumnDrag(column)"
					@dragend="dragColumn = null; dropColumn = null"
					@keydown.alt.left.prevent="moveColumn(column, -1)"
					@keydown.alt.right.prevent="moveColumn(column, 1)">{{ columnLabels[column] }}</span>
				<span v-if="column !== 'subject'" class="mail-table-resizer"
					:class="{ 'mail-table-resizer--leading': index === 2 }"
					:style="{ gridColumn: index + 1, justifySelf: index === 2 ? 'start' : 'end' }"
					role="separator" tabindex="0" aria-orientation="vertical"
					:aria-label="column === 'sender' ? t('mail', 'Sender column width') : t('mail', 'Date column width')"
					:aria-valuenow="column === 'sender' ? senderWidth : dateWidth"
					:aria-valuemin="column === 'sender' ? 100 : 80"
					:aria-valuemax="column === 'sender' ? 500 : 240"
					@pointerdown="startResize(column, $event)"
					@pointermove="moveResize" @pointerup="endResize" @pointercancel="endResize"
					@keydown.left.prevent="keyboardResize(column, index === 2 ? 10 : -10)"
					@keydown.right.prevent="keyboardResize(column, index === 2 ? -10 : 10)" />
			</template>
		</div>
		<transition-group :name="listTransitionName">
			<Envelope
				v-for="(env, index) in sortedEnvelops"
				:key="env.databaseId"
				:data="env"
				:mailbox="mailbox"
				:selected="selection.includes(env.databaseId)"
				:select-mode="selectMode"
				:has-multiple-accounts="hasMultipleAccounts"
				:selected-envelopes="selectedEnvelopes"
				:compact-mode="compactMode"
				:date-grouped="dateGrouped"
				@delete="$emit('delete', env.databaseId)"
				@update:selected="onEnvelopeSelectToggle(env, index, $event)"
				@select-multiple="onEnvelopeSelectMultiple(env, index)"
				@open:quick-actions-settings="showQuickActionsSettings = true" />
			<div
				v-if="loadMoreButton && !loadingMore"
				:key="'list-collapse-' + searchQuery"
				class="load-more"
				@click="$emit('load-more')">
				<AddIcon :size="16" />
				{{ loadMoreLabel }}
			</div>
			<div id="load-more-mail-messages" key="loadingMore" :class="{ 'icon-loading-small': loadingMore }" />
		</transition-group>

		<TagModal
			v-if="showTagModal"
			:account="account"
			:envelopes="selectedEnvelopes"
			@close="onCloseTagModal" />

		<MoveModal
			v-if="showMoveModal"
			:account="account"
			:envelopes="selectedEnvelopes"
			:move-thread="true"
			@close="onCloseMoveModal" />

		<NcDialog
			v-if="showQuickActionsSettings"
			:name="t('mail', 'Manage quick actions')"
			@closing="showQuickActionsSettings = false">
			<Settings :account="account" />
		</NcDialog>
	</div>
</template>

<script>
import { showError } from '@nextcloud/dialogs'
import { NcActionButton, NcActions, NcButton, NcDialog } from '@nextcloud/vue'
import { mapStores } from 'pinia'
import { differenceWith } from 'ramda'
import AlertOctagonIcon from 'vue-material-design-icons/AlertOctagonOutline.vue'
import IconSelect from 'vue-material-design-icons/CloseThick.vue'
import EmailRead from 'vue-material-design-icons/EmailOpenOutline.vue'
import EmailUnread from 'vue-material-design-icons/EmailOutline.vue'
import ImportantIcon from 'vue-material-design-icons/LabelVariant.vue'
import ImportantOutlineIcon from 'vue-material-design-icons/LabelVariantOutline.vue'
import OpenInNewIcon from 'vue-material-design-icons/OpenInNew.vue'
import AddIcon from 'vue-material-design-icons/Plus.vue'
import ShareIcon from 'vue-material-design-icons/ShareOutline.vue'
import IconFavorite from 'vue-material-design-icons/Star.vue'
import IconUnFavorite from 'vue-material-design-icons/StarOutline.vue'
import TagIcon from 'vue-material-design-icons/TagOutline.vue'
import IconDelete from 'vue-material-design-icons/TrashCanOutline.vue'
import Settings from '../components/quickActions/Settings.vue'
import Envelope from './Envelope.vue'
import MoveModal from './MoveModal.vue'
import TagModal from './TagModal.vue'
import dragEventBus from '../directives/drag-and-drop/util/dragEventBus.js'
import { matchError } from '../errors/match.js'
import NoTrashMailboxConfiguredError
	from '../errors/NoTrashMailboxConfiguredError.js'
import logger from '../logger.js'
import useMainStore from '../store/mainStore.js'

export default {
	name: 'EnvelopeList',
	components: {
		IconUnFavorite,
		EmailUnread,
		EmailRead,
		NcActions,
		AddIcon,
		NcButton,
		NcDialog,
		NcActionButton,
		Envelope,
		IconDelete,
		ImportantIcon,
		ImportantOutlineIcon,
		IconFavorite,
		IconSelect,
		MoveModal,
		OpenInNewIcon,
		ShareIcon,
		AlertOctagonIcon,
		TagIcon,
		TagModal,
		Settings,
	},

	props: {
		account: {
			type: Object,
			required: true,
		},

		loadMoreLabel: {
			type: String,
			default: t('mail', 'Load more'),
		},

		mailbox: {
			type: Object,
			required: true,
		},

		envelopes: {
			type: Array,
			required: true,
		},

		searchQuery: {
			type: String,
			required: false,
			default: undefined,
		},

		loadingMore: {
			type: Boolean,
			required: true,
		},

		loadMoreButton: {
			type: Boolean,
			required: false,
			default: false,
		},

		skipTransition: {
			type: Boolean,
			default: false,
		},

		compactMode: {
			type: Boolean,
			default: false,
		},

		dateGrouped: {
			type: Boolean,
			default: false,
		},
	},

	data() {
		return {
			selection: [],
			resizeState: null,
			dragColumn: null,
			dropColumn: null,
			localColumnOrder: null,
			columnOrderSaving: false,
			localSenderWidth: null,
			localDateWidth: null,
			showMoveModal: false,
			showTagModal: false,
			lastToggledIndex: undefined,
			defaultView: false,
			showQuickActionsSettings: false,
		}
	},

	computed: {
		...mapStores(useMainStore),
		tableView() {
			return this.mainStore.getPreference('layout-mode') === 'horizontal-split' && this.mainStore.getPreference('horizontal-table-view') === 'true'
		},
		rowSeparators() {
			return this.mainStore.getPreference('table-row-separators', 'true') === 'true'
		},
		columnSeparators() {
			return this.mainStore.getPreference('table-column-separators', 'false') === 'true'
		},
		senderWidth() {
			return this.localSenderWidth ?? Math.max(100, Math.min(500, Number(this.mainStore.getPreference('table-sender-width', '260')) || 260))
		},
		dateWidth() {
			return this.localDateWidth ?? Math.max(80, Math.min(240, Number(this.mainStore.getPreference('table-date-width', '120')) || 120))
		},
		columnOrder() {
			const order = this.localColumnOrder ?? this.mainStore.getPreference('table-column-order', 'sender,subject,date').split(',')
			return order.length === 3 && new Set(order).size === 3 && order.every(column => ['sender', 'subject', 'date'].includes(column)) ? order : ['sender', 'subject', 'date']
		},
		columnLabels() {
			return { sender: t('mail', 'Sender'), subject: t('mail', 'Subject'), date: t('mail', 'Date') }
		},
		tableStyle() {
			return { '--mail-table-areas': this.columnOrder.map(column => '"' + column + '"').join(' '), '--mail-table-tracks': this.columnOrder.map(column => ({ sender: 'minmax(0, min(var(--mail-sender-width), 45%))', subject: 'minmax(0, 1fr)', date: 'minmax(0, min(var(--mail-date-width), 35%))' })[column]).join(' '), '--mail-sender-position': this.columnOrder.indexOf('sender') + 1, '--mail-subject-position': this.columnOrder.indexOf('subject') + 1, '--mail-date-position': this.columnOrder.indexOf('date') + 1, '--mail-sender-border': this.columnOrder[0] === 'sender' ? '0px' : '1px', '--mail-subject-border': this.columnOrder[0] === 'subject' ? '0px' : '1px', '--mail-date-border': this.columnOrder[0] === 'date' ? '0px' : '1px', '--mail-sender-width': this.senderWidth + 'px', '--mail-date-width': this.dateWidth + 'px', '--mail-row-height': String(Math.max(0.5, Math.min(5, Number(this.mainStore.getPreference('table-row-height-factor', '2.6')) || 2.6))) }
		},
		sortOrder() {
			return this.mainStore.getPreference('sort-order', 'newest')
		},

		sortedEnvelops() {
			if (this.sortOrder === 'oldest') {
				return [...this.envelopes].sort((a, b) => {
					return a.dateInt < b.dateInt ? -1 : 1
				})
			}
			return [...this.envelopes]
		},

		selectMode() {
			// returns true when in selection mode (where the user selects several emails at once)
			return this.selection.length > 0
		},

		isAtLeastOneSelectedRead() {
			return this.selectedEnvelopes.some((env) => env.flags.seen === true)
		},

		isAtLeastOneSelectedUnread() {
			return this.selectedEnvelopes.some((env) => env.flags.seen === false)
		},

		isAtLeastOneSelectedImportant() {
			// returns true if at least one selected message is marked as important
			return this.selectedEnvelopes.some((env) => {
				return this.mainStore
					.getEnvelopeTags(env.databaseId)
					.some((tag) => tag.imapLabel === '$label1')
			})
		},

		isAtLeastOneSelectedUnimportant() {
			// returns true if at least one selected message is not marked as important
			return this.selectedEnvelopes.some((env) => {
				return !this.mainStore
					.getEnvelopeTags(env.databaseId)
					.some((tag) => tag.imapLabel === '$label1')
			})
		},

		isAtLeastOneSelectedJunk() {
			// returns true if at least one selected message is marked as junk
			return this.selectedEnvelopes.some((env) => {
				return this.mainStore.isEnvelopeJunk(env)
			})
		},

		isAtLeastOneSelectedNotJunk() {
			// returns true if at least one selected message is not marked as not junk
			return this.selectedEnvelopes.some((env) => {
				return !this.mainStore.isEnvelopeJunk(env)
			})
		},

		isAtLeastOneSelectedFavorite() {
			return this.selectedEnvelopes.some((env) => env.flags.flagged)
		},

		isAtLeastOneSelectedUnFavorite() {
			return this.selectedEnvelopes.some((env) => !env.flags.flagged)
		},

		selectedEnvelopes() {
			return this.sortedEnvelops.filter((env) => this.selection.includes(env.databaseId))
		},

		hasMultipleAccounts() {
			const mailboxIds = this.sortedEnvelops.map((envelope) => envelope.mailboxId)
			return Array.from(new Set(mailboxIds)).length > 1
		},

		listTransitionName() {
			return this.skipTransition ? 'disabled' : 'list'
		},
	},

	watch: {
		sortedEnvelops(newVal, oldVal) {
			// Unselect vanished envelopes
			const newIds = newVal.map((env) => env.databaseId)
			this.selection = this.selection.filter((id) => newIds.includes(id))
			differenceWith((a, b) => a.databaseId === b.databaseId, oldVal, newVal)
				.forEach((env) => {
					env.flags.selected = false
				})
		},
	},

	mounted() {
		dragEventBus.on('envelopes-dropped', this.unselectAll)
	},

	beforeDestroy() {
		dragEventBus.off('envelopes-dropped', this.unselectAll)
	},

	methods: {
		startColumnDrag(column, event) {
			if (this.columnOrderSaving || this.resizeState) {
				event.preventDefault()
				return
			}
			this.dragColumn = column
			event.dataTransfer.effectAllowed = 'move'
			event.dataTransfer.setData('text/plain', column)
		},
		finishColumnDrag(target) {
			const source = this.dragColumn
			this.dragColumn = null
			this.dropColumn = null
			if (source && source !== target) this.moveColumn(source, this.columnOrder.indexOf(target) - this.columnOrder.indexOf(source))
		},
		async moveColumn(column, delta) {
			if (this.columnOrderSaving) return
			const order = [...this.columnOrder]
			const from = order.indexOf(column)
			const to = from + delta
			if (from < 0 || to < 0 || to >= order.length) return
			order.splice(from, 1)
			order.splice(to, 0, column)
			this.localColumnOrder = order
			this.columnOrderSaving = true
			try {
				await this.mainStore.savePreference({ key: 'table-column-order', value: order.join(',') })
			} catch (error) {
				showError(t('mail', 'Could not save preferences'))
			} finally {
				this.localColumnOrder = null
				this.columnOrderSaving = false
			}
		},
		startResize(column, event) {
			if (event.button !== 0) return
			event.preventDefault()
			event.currentTarget.setPointerCapture(event.pointerId)
			this.resizeState = { column, x: event.clientX, width: column === 'sender' ? this.senderWidth : this.dateWidth }
		},
		moveResize(event) {
			if (!this.resizeState) return
			const { column, x, width } = this.resizeState
			this.resizeColumn(column, width + (event.clientX - x) * (this.columnOrder.indexOf(column) === 2 ? -1 : 1) * (getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1))
		},
		endResize() {
			if (!this.resizeState) return
			const { column } = this.resizeState
			this.resizeState = null
			this.saveColumn(column)
		},
		keyboardResize(column, delta) {
			this.resizeColumn(column, (column === 'sender' ? this.senderWidth : this.dateWidth) + delta)
			this.saveColumn(column)
		},
		resizeColumn(column, value) {
			if (column === 'sender') {
				this.localSenderWidth = Math.max(100, Math.min(500, value))
			} else {
				this.localDateWidth = Math.max(80, Math.min(240, value))
			}
		},
		async saveColumn(column) {
			try {
				await this.mainStore.savePreference({ key: 'table-' + column + '-width', value: String(column === 'sender' ? this.senderWidth : this.dateWidth) })
			} catch (error) {
				logger.error('Could not save column width', { error })
				showError(t('mail', 'Could not save preferences'))
			}
		},
		isEnvelopeSelected(idx) {
			if (this.selection.length === 0) {
				return false
			}

			return this.selection.includes(idx)
		},

		markSelectedRead() {
			this.selectedEnvelopes.forEach((envelope) => {
				this.mainStore.toggleEnvelopeSeen({
					envelope,
					seen: true,
				})
			})
			this.unselectAll()
		},

		markSelectedUnread() {
			this.selectedEnvelopes.forEach((envelope) => {
				this.mainStore.toggleEnvelopeSeen({
					envelope,
					seen: false,
				})
			})
			this.unselectAll()
		},

		markSelectionImportant() {
			this.selectedEnvelopes.forEach((envelope) => {
				this.mainStore.markEnvelopeImportantOrUnimportant({
					envelope,
					addTag: true,
				})
			})
			this.unselectAll()
		},

		markSelectionUnimportant() {
			this.selectedEnvelopes.forEach((envelope) => {
				this.mainStore.markEnvelopeImportantOrUnimportant({
					envelope,
					addTag: false,
				})
			})
			this.unselectAll()
		},

		async markSelectionJunk() {
			for (const envelope of this.selectedEnvelopes) {
				if (!this.mainStore.isEnvelopeJunk(envelope)) {
					await this.mainStore.toggleEnvelopeJunk({
						envelope,
						removeEnvelope: await this.mainStore.moveEnvelopeToJunk(envelope),
					})
				}
			}
			this.unselectAll()
		},

		async markSelectionNotJunk() {
			for (const envelope of this.selectedEnvelopes) {
				if (this.mainStore.isEnvelopeJunk(envelope)) {
					await this.mainStore.toggleEnvelopeJunk({
						envelope,
						removeEnvelope: await this.mainStore.moveEnvelopeToJunk(envelope),
					})
				}
			}
			this.unselectAll()
		},

		unfavoriteAll() {
			this.selectedEnvelopes.forEach((envelope) => {
				this.mainStore.markEnvelopeFavoriteOrUnfavorite({
					envelope,
					favFlag: false,
				})
			})
			this.unselectAll()
		},

		favoriteAll() {
			this.selectedEnvelopes.forEach((envelope) => {
				this.mainStore.markEnvelopeFavoriteOrUnfavorite({
					envelope,
					favFlag: true,
				})
			})
			this.unselectAll()
		},

		async deleteAllSelected() {
			let nextEnvelopeToNavigate
			let isAllSelected

			if (this.selectedEnvelopes.length === this.sortedEnvelops.length) {
				isAllSelected = true
			} else {
				const indexSelectedEnvelope = this.selectedEnvelopes.findIndex((selectedEnvelope) => selectedEnvelope.databaseId === this.$route.params.threadId)

				// one of threads is selected
				if (indexSelectedEnvelope !== -1) {
					const lastSelectedEnvelope = this.selectedEnvelopes[this.selectedEnvelopes.length - 1]
					const diff = this.sortedEnvelops.filter((envelope) => envelope === lastSelectedEnvelope || !this.selectedEnvelopes.includes(envelope))
					const lastIndex = diff.indexOf(lastSelectedEnvelope)
					nextEnvelopeToNavigate = diff[lastIndex === 0 ? 1 : lastIndex - 1]
				}
			}

			try {
				for (const envelope of this.selectedEnvelopes) {
					logger.info(`deleting thread ${envelope.threadRootId}`)
					await this.mainStore.deleteThread({
						envelope,
					})
				}
			} catch (error) {
				showError(await matchError(error, {
					[NoTrashMailboxConfiguredError.getName()]() {
						return t('mail', 'No trash folder configured')
					},
					default(error) {
						logger.error('could not delete message', error)
						return t('mail', 'Could not delete message')
					},
				}))
			}
			if (nextEnvelopeToNavigate) {
				await this.$router.push({
					name: 'message',
					params: {
						mailboxId: this.$route.params.mailboxId,
						threadId: nextEnvelopeToNavigate.databaseId,
					},
				})

				// Get new messages
				await this.mainStore.fetchNextEnvelopes({
					mailboxId: this.mailbox.databaseId,
					query: this.searchQuery,
					quantity: this.selectedEnvelopes.length,
				})
			} else if (isAllSelected) {
				await this.$router.push({
					name: 'mailbox',
					params: {
						mailboxId: this.$route.params.mailboxId,
					},
				})
			}
			this.unselectAll()
		},

		setEnvelopeSelected(envelope, selected) {
			const alreadySelected = this.selection.includes(envelope.databaseId)
			if (selected && !alreadySelected) {
				envelope.flags.selected = true
				this.selection.push(envelope.databaseId)
			} else if (!selected && alreadySelected) {
				envelope.flags.selected = false
				this.selection.splice(this.selection.indexOf(envelope.databaseId), 1)
			}
		},

		onEnvelopeSelectToggle(envelope, index, selected) {
			this.lastToggledIndex = index
			this.setEnvelopeSelected(envelope, selected)
		},

		onEnvelopeSelectMultiple(envelope, index) {
			const lastToggledIndex = this.lastToggledIndex
				?? this.findSelectionIndex(parseInt(this.$route.params.threadId))
				?? undefined
			if (lastToggledIndex === undefined) {
				return
			}

			const start = Math.min(lastToggledIndex, index)
			const end = Math.max(lastToggledIndex, index)
			const selected = this.selection.includes(envelope.databaseId)
			for (let i = start; i <= end; i++) {
				this.setEnvelopeSelected(this.sortedEnvelops[i], !selected)
			}
			this.lastToggledIndex = index
		},

		unselectAll() {
			this.sortedEnvelops.forEach((env) => {
				env.flags.selected = false
			})
			this.selection = []
		},

		onOpenMoveModal() {
			this.showMoveModal = true
		},

		onOpenTagModal() {
			this.showTagModal = true
		},

		onCloseTagModal() {
			this.showTagModal = false
		},

		async forwardSelectedAsAttachment() {
			await this.mainStore.startComposerSession({
				forwardedMessages: [...this.selection],
			})
			this.unselectAll()
		},

		onCloseMoveModal() {
			this.showMoveModal = false
			this.unselectAll()
		},

		/**
		 * Find the envelope list index of a given envelope's database id.
		 *
		 * @param {number} databaseId of the given envelope
		 * @return {number|undefined} Index or undefined if not found in the envelope list
		 */
		findSelectionIndex(databaseId) {
			for (const [index, envelope] of this.sortedEnvelops.entries()) {
				if (envelope.databaseId === databaseId) {
					return index
				}
			}

			return undefined
		},
	},
}
</script>

<style lang="scss" scoped>
div {
	// So we can align the loading spinner in the Priority inbox
	position: relative;
}

.load-more {
	text-align: center;
	margin-top: 10px;
	cursor: pointer;
	margin-inline-start: 28px;
	color: var(--color-text-maxcontrast);
	display: inline-flex;
	gap: 12px;
	.plus-icon{
		transform: translateX(-8px);
	}
}

.multiselect-header {
	display: flex;
	flex-direction: row;
	align-items: center;
	justify-content: center;
	background-color: var(--color-main-background-translucent);
	position: sticky;
	top: 0;
	height: 48px;
	z-index: 100;
	.action-buttons {
		display: flex;
	}
}

#load-more-mail-messages {
	background-position: 9px center;
}

.multiselect-header-enter-active,
.multiselect-header-leave-active,
.list-enter-active,
.list-leave-active {
	transition: all calc(var(--animation-slow) / 2);
}

.multiselect-header-enter,
.multiselect-header-leave-to,
.list-enter,
.list-leave-to {
	opacity: 0;
	height: 0;
	transform: scaleY(0);
}

#action-label {
	vertical-align: middle;
}
@media only screen and (min-width: 600px) {
	#action-label {
		display: block;
	}
}

:deep(.button-vue--text-only) {
	padding: 0 !important;
}

.mail-table :deep(.list-item--compact.list-item--one-line) {
	min-height: var(--mail-effective-row-height);
	padding-block: 0;
	align-items: center;
}
.mail-table :deep(.list-item--compact.list-item--one-line .list-item__anchor) {
	margin-block: 0;
	min-height: var(--mail-effective-row-height);
	align-items: center;
}
.mail-table {
	--mail-effective-row-height: max(calc(var(--default-font-size, 1rem) * var(--mail-row-height)), calc(var(--default-font-size, 1rem) * var(--default-line-height, 1.5)));
	--mail-table-leading: 56px;
	--mail-table-trailing: 8px;
	--mail-table-tracks: minmax(0, min(var(--mail-sender-width), 45%)) minmax(0, 1fr) minmax(0, min(var(--mail-date-width), 35%));
}
.mail-table :deep(.list-item__wrapper:has(.list-item--compact.list-item--one-line)) {
	padding-block: 0;
}
.mail-table :deep(.list-item--compact.list-item--one-line .hovering-status),
.mail-table :deep(.list-item--compact.list-item--one-line .compact-checkbox-wrapper),
.mail-table :deep(.list-item--compact.list-item--one-line .compact-checkbox),
.mail-table :deep(.list-item--compact.list-item--one-line .compact-checkbox .checkbox-radio-switch__label) {
	height: var(--mail-effective-row-height);
	min-height: 0;
	margin-block: 0;
	padding-block: 0;
	display: flex;
	align-items: center;
}
.mail-table :deep(.list-item--compact.list-item--one-line .compact-checkbox .checkbox-radio-switch__content) {
	min-height: 0;
	margin-block: 0;
	padding-block: 0;
}
.mail-table :deep(.list-item--compact.list-item--one-line .list-item__hoverable) {
	height: var(--mail-effective-row-height);
}
.mail-table :deep(.list-item--compact.list-item--one-line .list-item__hoverable button) {
	min-height: 0;
	height: var(--mail-effective-row-height);
	padding-block: 0;
}
.mail-table :deep(.list-item--compact.list-item--one-line .list-item__hoverable svg) {
	max-height: var(--mail-effective-row-height);
}
.mail-table-header,
.mail-table :deep(.list-item--one-line .list-item-content) {
	display: grid;
	grid-template-columns: var(--mail-table-tracks);
	align-items: center;
	box-sizing: border-box;
}
.mail-table-header {
	position: relative;
	padding-inline: var(--mail-table-leading) var(--mail-table-trailing);
	font-weight: bold;
}
.mail-table-header > span:not(.mail-table-resizer) {
	min-width: 0;
	padding-inline-start: 8px;
	overflow: hidden;
	text-overflow: ellipsis;
}
.mail-table-resizer {
	grid-row: 1;
	justify-self: end;
	z-index: 1;
	width: 12px;
	height: 28px;
	cursor: col-resize;
	touch-action: none;
	box-sizing: border-box;
	border-inline-end: 1px solid var(--color-border);
	
}
.mail-table-resizer--leading {
	border-inline-end: 0;
	border-inline-start: 1px solid var(--color-border);
}
.mail-table-resizer:hover, .mail-table-resizer:focus-visible {
	border-color: var(--color-primary-element);
}
.mail-table :deep(.list-item__wrapper:has(.list-item--one-line)) {
	box-sizing: border-box;
	padding-inline: 4px;
}
.mail-table :deep(.list-item--one-line .list-item__anchor) {
	position: relative;
	display: grid;
	grid-template-columns: calc(var(--mail-table-leading) - 4px - var(--default-grid-baseline)) minmax(0, 1fr);
	padding-inline-end: calc(var(--mail-table-trailing) - 4px - var(--default-grid-baseline));
	box-sizing: border-box;
}
.mail-table :deep(.list-item--one-line .list-item__anchor > .hovering-status) {
	grid-column: 1;
	grid-row: 1;
}
.mail-table :deep(.list-item--one-line .list-item__anchor > .list-item-content) {
	grid-column: 2;
	grid-row: 1;
	width: 100%;
}
.mail-table :deep(.list-item--one-line .list-item-content) {
	position: relative;
	margin: 0;
	flex: 1 1 0;
	min-width: 0;
	padding: 0;
}
.mail-table :deep(.list-item--one-line .list-item-content__inner) {
	display: contents;
}
.mail-table :deep(.list-item--one-line .list-item-content__name),
.mail-table :deep(.list-item--one-line .list-item-content__inner__main),
.mail-table :deep(.list-item--one-line .list-item-content__inner__details) {
	box-sizing: border-box;
	min-width: 0;
	max-width: none;
	width: 100%;
	margin: 0;
	padding-inline-start: 8px;
	overflow: hidden;
}
.mail-table :deep(.list-item--one-line .list-item-content__inner__details) {
	display: grid;
	grid-template-columns: minmax(0, 1fr) 2rem;
	column-gap: 4px;
	align-items: center;
	padding-inline-end: 4px;
}
.mail-table :deep(.list-item--one-line .list-item-content__inner__details__details) {
	grid-column: 1;
	text-align: end;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	font-variant-numeric: tabular-nums;
}
.mail-table :deep(.list-item--one-line .list-item-content__inner__details__extra) {
	grid-column: 2;
	justify-self: center;
	min-width: 0;
}
.mail-table-rows :deep(.envelope) {
	border-bottom: 1px solid var(--color-border);
}
.mail-table-heading { cursor: grab; }
.mail-table-drop { outline: 2px solid var(--color-primary-element); outline-offset: -2px; }
.mail-table :deep(.list-item--one-line .list-item-content__name) { grid-column: var(--mail-sender-position); grid-row: 1; }
.mail-table :deep(.list-item--one-line .list-item-content__inner__main) { grid-column: var(--mail-subject-position); grid-row: 1; }
.mail-table :deep(.list-item--one-line .list-item-content__inner__details) { grid-column: var(--mail-date-position); grid-row: 1; }
.mail-table-columns :deep(.list-item--one-line .list-item-content__name) { border-inline-start: var(--mail-sender-border) solid var(--color-border); }
.mail-table-columns :deep(.list-item--one-line .list-item-content__inner__main) { border-inline-start: var(--mail-subject-border) solid var(--color-border); }
.mail-table-columns :deep(.list-item--one-line .list-item-content__inner__details) { border-inline-start: var(--mail-date-border) solid var(--color-border); }
@media (max-width: 700px) {
	.mail-table-header {
		display: none;
	}
}
</style>
