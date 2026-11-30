<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\Mail\Tests\Unit\Exception;

use ChristophWurst\Nextcloud\Testing\TestCase;
use Exception;
use Horde_Imap_Client_Exception;
use OCA\Mail\Exception\CouldNotConnectException;
use Throwable;

final class CouldNotConnectExceptionTest extends TestCase {
	public function reasonData(): \Iterator {
		yield 'wrong password' => [new Horde_Imap_Client_Exception('Authentication failed.', Horde_Imap_Client_Exception::LOGIN_AUTHENTICATIONFAILED), 'AUTHENTICATION_WRONG_PASSWORD'];
		yield 'denied' => [new Horde_Imap_Client_Exception('Mail server denied authentication.', Horde_Imap_Client_Exception::LOGIN_AUTHENTICATIONFAILED), 'AUTHENTICATION_DENIED'];
		yield 'rate limited' => [new Horde_Imap_Client_Exception('Too many auth attempts', Horde_Imap_Client_Exception::LOGIN_AUTHENTICATIONFAILED), 'AUTHENTICATION'];
		yield 'expired password' => [new Horde_Imap_Client_Exception('', Horde_Imap_Client_Exception::LOGIN_EXPIRED), 'AUTHENTICATION'];
		yield 'not authorized' => [new Horde_Imap_Client_Exception('', Horde_Imap_Client_Exception::LOGIN_AUTHORIZATIONFAILED), 'AUTHENTICATION'];
		yield 'unreachable' => [new Horde_Imap_Client_Exception('', Horde_Imap_Client_Exception::SERVER_CONNECT), 'CONNECTION_ERROR'];
		yield 'TLS failure' => [new Horde_Imap_Client_Exception('', Horde_Imap_Client_Exception::LOGIN_TLSFAILURE), 'OTHER'];
		yield 'other exception' => [new Exception('nope'), 'OTHER'];
	}

	/**
	 * @dataProvider reasonData
	 */
	public function testReason(Throwable $previous, string $expected): void {
		$exception = new CouldNotConnectException($previous, 'IMAP', 'imap.example.com', 993);

		$this->assertSame($expected, $exception->getReason());
	}
}
