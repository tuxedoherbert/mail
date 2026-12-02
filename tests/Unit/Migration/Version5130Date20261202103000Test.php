<?php

declare(strict_types=1);

/*
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Mail\Tests\Unit\Migration;

use ChristophWurst\Nextcloud\Testing\TestCase;
use Doctrine\DBAL\Schema\Table as DBALTable;
use OCA\Mail\Migration\Version5130Date20261202103000;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Schema\ITable;
use OCP\Migration\IOutput;
use PHPUnit\Framework\MockObject\MockObject;

final class Version5130Date20261202103000Test extends TestCase {

	private IOutput&MockObject $output;
	private ISchemaWrapper&MockObject $schema;
	private Version5130Date20261202103000 $migration;

	protected function setUp(): void {
		parent::setUp();

		$this->output = $this->createMock(IOutput::class);
		$this->schema = $this->createMock(ISchemaWrapper::class);
		$this->migration = new Version5130Date20261202103000();
	}

	/**
	 * ITable only exists on Nextcloud 35+; older servers return a plain DBAL table
	 */
	private function createTableMock(): MockObject {
		if (interface_exists(ITable::class)) {
			return $this->createMock(ITable::class);
		}
		return $this->createMock(DBALTable::class);
	}

	public function testAddsTagIdIndex(): void {
		$table = $this->createTableMock();
		$table->method('hasIndex')
			->with('mail_msg_tags_tag_id_idx')
			->willReturn(false);
		$table->expects(self::once())
			->method('addIndex')
			->with(['tag_id'], 'mail_msg_tags_tag_id_idx');
		$this->schema->method('hasTable')
			->with('mail_message_tags')
			->willReturn(true);
		$this->schema->method('getTable')
			->with('mail_message_tags')
			->willReturn($table);

		self::assertSame($this->schema, $this->migration->changeSchema($this->output, fn () => $this->schema, []));
	}

	public function testSkipsExistingIndex(): void {
		$table = $this->createTableMock();
		$table->method('hasIndex')
			->with('mail_msg_tags_tag_id_idx')
			->willReturn(true);
		$table->expects(self::never())
			->method('addIndex');
		$this->schema->method('hasTable')
			->with('mail_message_tags')
			->willReturn(true);
		$this->schema->method('getTable')
			->with('mail_message_tags')
			->willReturn($table);

		self::assertNull($this->migration->changeSchema($this->output, fn () => $this->schema, []));
	}

	public function testReturnsNullWithoutTable(): void {
		$this->schema->method('hasTable')
			->with('mail_message_tags')
			->willReturn(false);
		$this->schema->expects(self::never())
			->method('getTable');

		self::assertNull($this->migration->changeSchema($this->output, fn () => $this->schema, []));
	}
}
