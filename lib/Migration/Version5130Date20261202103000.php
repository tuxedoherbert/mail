<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Mail\Migration;

use Closure;
use OCP\DB\ISchemaWrapper;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * @psalm-api
 */
class Version5130Date20261202103000 extends SimpleMigrationStep {

	/**
	 * @param Closure(): ISchemaWrapper $schemaClosure
	 */
	#[\Override]
	public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
		$schema = $schemaClosure();

		if (!$schema->hasTable('mail_message_tags')) {
			return null;
		}

		$table = $schema->getTable('mail_message_tags');

		if ($table->hasIndex('mail_msg_tags_tag_id_idx')) {
			return null;
		}

		// tag_id drives the tag-filtered search in MessageMapper::findIdsByQuery; kept
		// single-column because imap_message_id (1023 chars) is too wide to index alongside
		$table->addIndex(['tag_id'], 'mail_msg_tags_tag_id_idx');

		return $schema;
	}
}
