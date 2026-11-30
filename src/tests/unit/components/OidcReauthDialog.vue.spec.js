/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { createTestingPinia } from '@pinia/testing'
import { shallowMount } from '@vue/test-utils'
import { setActivePinia } from 'pinia'
import OidcReauthDialog from '../../../components/OidcReauthDialog.vue'
import Nextcloud from '../../../mixins/Nextcloud.js'
import useMainStore from '../../../store/mainStore.js'
import * as oidc from '../../../util/oidc.js'

vi.mock('@nextcloud/dialogs', async (importOriginal) => ({
	...await importOriginal(),
	showSuccess: vi.fn(),
	showError: vi.fn(),
}))
vi.mock('../../../util/oidc.js', async (importOriginal) => ({
	...await importOriginal(),
	openOidcConsent: vi.fn(),
	loadOidcProviders: vi.fn().mockReturnValue([{ emailDomain: 'example.com' }]),
}))

describe('OidcReauthDialog', () => {
	it('clears the connection error after reconnecting', async () => {
		setActivePinia(createTestingPinia({ stubActions: false }))
		const store = useMainStore()
		store.addAccountMutation({
			id: 13,
			emailAddress: 'jane@example.com',
			mailboxes: [],
			authMethod: 'xoauth2',
			oauthNeedsReauth: true,
			error: true,
			errorReason: 'AUTHENTICATION',
		})
		store.syncMailboxesForAccount = vi.fn().mockResolvedValue(undefined)
		oidc.openOidcConsent.mockResolvedValue(undefined)
		const dialog = shallowMount(OidcReauthDialog, { global: { mixins: [Nextcloud] } })

		await dialog.vm.reconnect()

		const account = store.getAccounts.find(({ id }) => id === 13)
		expect(account.oauthNeedsReauth).toBe(false)
		expect(account.error).toBe(false)
		expect(account.errorReason).toBeUndefined()
	})
})
