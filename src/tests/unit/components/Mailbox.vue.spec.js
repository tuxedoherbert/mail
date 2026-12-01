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
		store.getEnvelopes = vi.fn().mockReturnValue([{ databaseId: 1 }])
		store.getRecursiveMailboxIterator = vi.fn().mockReturnValue([])
		store.setHasFetchedInitialEnvelopesMutation = vi.fn()
		store.fetchEnvelopes = vi.fn()
			.mockRejectedValueOnce(new MailboxNotCachedError('22 is not cached'))
			.mockResolvedValue([])
		store.syncEnvelopes = vi.fn()
		store.updateSyncTimestamp = vi.fn()
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	function mountMailbox(props = {}) {
		return shallowMount(Mailbox, {
			props: {
				account: { id: 4 },
				mailbox: { databaseId: 22, accountId: 4 },
				bus: { on: vi.fn(), off: vi.fn() },
				searchQuery: 'is:pi-other',
				...props,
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

	describe('mount', () => {
		beforeEach(() => {
			store.fetchEnvelopes = vi.fn().mockResolvedValue([])
			store.syncEnvelopes = vi.fn().mockResolvedValue([])
		})

		it('loads a section that mounts after the first folder without syncing it', async () => {
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockReturnValue([])

			mountMailbox()
			await flushPromises()

			expect(store.fetchEnvelopes).toHaveBeenCalledWith({ mailboxId: 22, query: 'is:pi-other', limit: 20 })
			expect(store.syncEnvelopes).not.toHaveBeenCalled()
			expect(store.getRecursiveMailboxIterator).not.toHaveBeenCalled()
			expect(store.setHasFetchedInitialEnvelopesMutation).not.toHaveBeenCalled()
		})

		it('does not reload a section whose list is already in the store', async () => {
			store.hasFetchedInitialEnvelopes = true

			mountMailbox()
			await flushPromises()

			expect(store.fetchEnvelopes).not.toHaveBeenCalled()
			expect(store.syncEnvelopes).not.toHaveBeenCalled()
		})

		it('checks the list of its own search when deciding to load', async () => {
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockImplementation((mailboxId, query) => (query === undefined ? [{ databaseId: 1 }] : []))

			mountMailbox()
			await flushPromises()

			expect(store.fetchEnvelopes).toHaveBeenCalledWith({ mailboxId: 22, query: 'is:pi-other', limit: 20 })
		})

		it('syncs the search it has after its first load when the search changes during the first mount', async () => {
			let resolveLoad
			store.hasFetchedInitialEnvelopes = false
			store.getEnvelopes = vi.fn().mockReturnValue([])
			store.fetchEnvelopes = vi.fn()
				.mockReturnValueOnce(new Promise((resolve) => {
					resolveLoad = resolve
				}))
				.mockResolvedValue([])

			const view = mountMailbox({ searchQuery: undefined })
			await view.setProps({ searchQuery: 'not:starred' })
			resolveLoad([])
			await flushPromises()

			expect(store.syncEnvelopes).toHaveBeenCalledWith({ mailboxId: 22, query: 'not:starred', init: false })
			expect(store.setHasFetchedInitialEnvelopesMutation).toHaveBeenCalledWith(true)
		})

		it('prefetches the other folders on the initial mount only', async () => {
			store.hasFetchedInitialEnvelopes = false

			mountMailbox()
			await flushPromises()

			expect(store.fetchEnvelopes).toHaveBeenCalledWith({ mailboxId: 22, query: 'is:pi-other', limit: 20 })
			expect(store.syncEnvelopes).toHaveBeenCalledWith({ mailboxId: 22, query: 'is:pi-other', init: false })
			expect(store.getRecursiveMailboxIterator).toHaveBeenCalledWith(4)
			expect(store.setHasFetchedInitialEnvelopesMutation).toHaveBeenCalledWith(true)
		})

		it('does not start a cache initialization loop for an uncached folder opened after the first mount', async () => {
			let initialized = false
			let notCachedCount = 0
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockReturnValue([])
			store.syncEnvelopes = vi.fn().mockImplementation(({ mailboxId, init }) => {
				if (mailboxId === 22) {
					return new Promise(() => {})
				}
				if (mailboxId === 23 && init) {
					initialized = true
				}
				return Promise.resolve([])
			})
			store.fetchEnvelopes = vi.fn().mockImplementation(({ mailboxId }) => {
				if (mailboxId === 23 && !initialized && notCachedCount < 10) {
					notCachedCount++
					return Promise.reject(new MailboxNotCachedError('23 is not cached'))
				}
				return Promise.resolve([])
			})

			const view = mountMailbox()
			await flushPromises()
			await view.setProps({ mailbox: { databaseId: 23, accountId: 4 } })
			await flushPromises()

			expect(store.fetchEnvelopes.mock.calls.filter(([args]) => args.mailboxId === 23)).toHaveLength(2)
			expect(store.syncEnvelopes).toHaveBeenCalledWith({ mailboxId: 23, query: 'is:pi-other', init: true })
		})

		it('syncs a cached folder opened after the first mount', async () => {
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockReturnValue([])
			store.syncEnvelopes = vi.fn().mockImplementation(({ mailboxId }) => (mailboxId === 22
				? new Promise(() => {})
				: Promise.resolve([])))

			const view = mountMailbox()
			await flushPromises()
			await view.setProps({ mailbox: { databaseId: 23, accountId: 4 } })
			await flushPromises()

			expect(store.syncEnvelopes).toHaveBeenCalledWith({ mailboxId: 23, query: 'is:pi-other', init: false })
		})

		it('shows no error when the load of the previous folder fails late', async () => {
			let rejectLoad
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockReturnValue([])
			store.fetchEnvelopes = vi.fn()
				.mockReturnValueOnce(new Promise((resolve, reject) => {
					rejectLoad = reject
				}))
				.mockResolvedValue([])

			const view = mountMailbox()
			await view.setProps({ mailbox: { databaseId: 23, accountId: 4 } })
			rejectLoad(new Error('server error'))
			await flushPromises()

			expect(view.vm.error).toBe(false)
			expect(view.vm.loadingEnvelopes).toBe(false)
		})

		it('shows no error when a folder is replaced by another folder while its list is loading', async () => {
			let rejectLoad
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockImplementation((mailboxId) => (mailboxId === 22 ? [{ databaseId: 1 }] : []))
			store.fetchEnvelopes = vi.fn()
				.mockReturnValueOnce(new Promise((resolve, reject) => {
					rejectLoad = reject
				}))
				.mockResolvedValue([])

			const view = mountMailbox()
			await view.setProps({ mailbox: { databaseId: 23, accountId: 4 } })
			await view.setProps({ mailbox: { databaseId: 24, accountId: 4 } })
			rejectLoad(new Error('server error'))
			await flushPromises()

			expect(view.vm.error).toBe(false)
		})

		it('ignores the load of a section that was unmounted while it was loading', async () => {
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockReturnValue([])
			let rejectLoad
			store.fetchEnvelopes = vi.fn().mockReturnValueOnce(new Promise((resolve, reject) => {
				rejectLoad = reject
			}))

			const view = mountMailbox()
			view.unmount()
			rejectLoad(new MailboxNotCachedError('22 is not cached'))
			await flushPromises()

			expect(store.syncEnvelopes).not.toHaveBeenCalled()
		})

		it('does not sync when the load fails', async () => {
			const error = new Error('server error')
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockReturnValue([])
			store.fetchEnvelopes = vi.fn().mockRejectedValue(error)

			const view = mountMailbox()
			await flushPromises()

			expect(view.vm.error).toBe(error)
			expect(store.syncEnvelopes).not.toHaveBeenCalled()
		})

		it('does not sync the previous folder when the folder changes during the load', async () => {
			let resolveLoad
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockReturnValue([])
			store.fetchEnvelopes = vi.fn()
				.mockReturnValueOnce(new Promise((resolve) => {
					resolveLoad = resolve
				}))
				.mockResolvedValue([])

			const view = mountMailbox()
			await view.setProps({ mailbox: { databaseId: 23, accountId: 4 } })
			resolveLoad([])
			await flushPromises()

			expect(store.syncEnvelopes).not.toHaveBeenCalledWith({ mailboxId: 22, query: 'is:pi-other', init: false })
			expect(store.syncEnvelopes).toHaveBeenCalledTimes(1)
			expect(store.syncEnvelopes).toHaveBeenCalledWith({ mailboxId: 23, query: 'is:pi-other', init: false })
		})

		it('does not sync the previous search when the search changes during the load', async () => {
			let resolveLoad
			store.hasFetchedInitialEnvelopes = true
			store.getEnvelopes = vi.fn().mockReturnValue([])
			store.fetchEnvelopes = vi.fn()
				.mockReturnValueOnce(new Promise((resolve) => {
					resolveLoad = resolve
				}))
				.mockResolvedValue([])

			const view = mountMailbox()
			await view.setProps({ searchQuery: 'is:pi-important' })
			resolveLoad([])
			await flushPromises()

			expect(store.fetchEnvelopes).toHaveBeenCalledWith({ mailboxId: 22, query: 'is:pi-important', limit: 20 })
			expect(store.syncEnvelopes).not.toHaveBeenCalled()
		})
	})
})
