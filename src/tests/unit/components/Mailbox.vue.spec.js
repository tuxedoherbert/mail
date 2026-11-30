/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Mailbox from '../../../components/Mailbox.vue'
import MailboxLockedError from '../../../errors/MailboxLockedError.js'
import MailboxNotCachedError from '../../../errors/MailboxNotCachedError.js'
import Nextcloud from '../../../mixins/Nextcloud.js'
import useMainStore from '../../../store/mainStore.js'

describe('Mailbox', () => {
	let store

	beforeEach(() => {
		setActivePinia(createPinia())

		store = useMainStore()
		store.hasFetchedInitialEnvelopes = true
		store.getEnvelopes = vi.fn().mockReturnValue([])
		store.fetchEnvelopes = vi.fn()
			.mockRejectedValueOnce(new MailboxNotCachedError('22 is not cached'))
			.mockResolvedValue([])
		store.syncEnvelopes = vi.fn()
		store.updateSyncTimestamp = vi.fn()
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	function mountMailbox(account = { id: 4 }) {
		return shallowMount(Mailbox, {
			props: {
				account,
				mailbox: { databaseId: 22, accountId: 4 },
				bus: { on: vi.fn(), off: vi.fn() },
				searchQuery: 'is:pi-other',
			},
			global: {
				mixins: [Nextcloud],
			},
		})
	}

	it('removes its bus handlers when unmounted', () => {
		const view = mountMailbox()
		const bus = view.props('bus')

		view.unmount()

		expect(bus.off.mock.calls).toEqual(bus.on.mock.calls)
	})

	it.each([
		[undefined, 1],
		[true, 0],
	])('prefetches the other folders only if the account can connect (error: %s)', async (error, calls) => {
		const account = { id: 4, error, mailboxes: [22] }
		store.accountsUnmapped = { 4: account }
		store.hasFetchedInitialEnvelopes = false
		store.fetchEnvelopes = vi.fn().mockResolvedValue([])
		store.syncEnvelopes.mockResolvedValue([])
		store.getRecursiveMailboxIterator = vi.fn().mockReturnValue([])
		const view = mountMailbox(account)
		await flushPromises()

		expect(store.getRecursiveMailboxIterator).toHaveBeenCalledTimes(calls)
		expect(store.hasFetchedInitialEnvelopes).toBe(calls === 1)
		view.unmount()
	})

	it.each([
		[undefined, 1],
		[true, 0],
	])('prefetches the other folders of the unified account only if every account can connect (error: %s)', async (error, calls) => {
		store.hasFetchedInitialEnvelopes = false
		store.fetchEnvelopes = vi.fn().mockResolvedValue([])
		store.syncEnvelopes.mockResolvedValue([])
		store.getRecursiveMailboxIterator = vi.fn().mockReturnValue([])
		store.accountsUnmapped = {
			1: { id: 1, error, mailboxes: [5] },
			4: { id: 4, mailboxes: [6] },
			7: { id: 7, error: true, mailboxes: [] },
		}
		store.accountList = [1, 4, 7]
		const view = mountMailbox({ id: 'unified', isUnified: true })
		await flushPromises()

		expect(store.getRecursiveMailboxIterator).toHaveBeenCalledTimes(calls)
		view.unmount()
	})

	it('initializes an uncached folder and then loads its messages', async () => {
		store.syncEnvelopes.mockResolvedValue([])
		const view = mountMailbox()

		await view.vm.loadEnvelopes()

		expect(store.syncEnvelopes).toHaveBeenCalledWith({ mailboxId: 22, query: 'is:pi-other', init: true })
		expect(store.fetchEnvelopes).toHaveBeenCalledTimes(2)
		expect(view.vm.syncedMailboxes.has('22is:pi-other')).toBe(true)
		expect(view.vm.loadingCacheInitialization).toBe(false)
		expect(view.vm.error).toBe(false)
	})

	it('loads the messages when another section is already initializing the folder', async () => {
		store.syncEnvelopes.mockRejectedValue(new MailboxLockedError('22 is already being synced'))
		const view = mountMailbox()

		await view.vm.loadEnvelopes()

		expect(store.syncEnvelopes).toHaveBeenCalledTimes(1)
		expect(store.fetchEnvelopes).toHaveBeenCalledTimes(2)
		expect(view.vm.loadingCacheInitialization).toBe(false)
		expect(view.vm.error).toBe(false)
	})

	it('shows an error when the initialization fails otherwise', async () => {
		const error = new Error('server error')
		store.syncEnvelopes.mockRejectedValue(error)
		const view = mountMailbox()

		await view.vm.loadEnvelopes()

		expect(store.fetchEnvelopes).toHaveBeenCalledTimes(1)
		expect(view.vm.error).toBe(error)
		expect(view.vm.loadingCacheInitialization).toBe(false)
	})
})
