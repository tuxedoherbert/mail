<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2017 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Mail\Controller;

use OCA\Mail\Contracts\IUserPreferences;
use OCA\Mail\Exception\ClientException;
use OCA\Mail\Http\TrapError;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\OpenAPI;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IRequest;

#[OpenAPI(scope: OpenAPI::SCOPE_IGNORE)]
class PreferencesController extends Controller {
	/**
	 * @param IRequest $request
	 * @param IUserPreferences $userPreference
	 * @param string $UserId
	 */
	public function __construct(
		IRequest $request,
		private IUserPreferences $userPreference,
		private string $userId,
	) {
		parent::__construct('mail', $request);
	}

	/**
	 * @param string $id
	 * @return JSONResponse
	 */
	#[NoAdminRequired]
	#[TrapError]
	public function show(string $id): JSONResponse {
		return new JSONResponse([
			'value' => $this->userPreference->getPreference($this->userId, $id)
		]);
	}

	/**
	 * @param string $key
	 * @param string $value
	 * @return JSONResponse
	 * @throws ClientException
	 */
	#[NoAdminRequired]
	#[TrapError]
	public function update($key, $value): JSONResponse {
		if (is_null($key) || is_null($value)) {
			throw new ClientException('key or value missing');
		}

		if ($key === 'table-column-order') {
			if (!is_string($value) || !in_array($value, ['sender,subject,date', 'sender,date,subject', 'subject,sender,date', 'subject,date,sender', 'date,sender,subject', 'date,subject,sender'], true)) {
				throw new ClientException('Invalid table column order');
			}
		}
		if ($key === 'table-row-height-factor') {
			if (!is_string($value) || !preg_match('/^(?:0\.[5-9]|[1234](?:\.[0-9])?|5(?:\.0)?)$/D', $value)) {
				throw new ClientException('Invalid table row height');
			}
		}

		$newValue = $this->userPreference->setPreference($this->userId, $key, $value);

		return new JSONResponse([
			'value' => $newValue,
		]);
	}
}
