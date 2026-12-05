"""Land Check accounts (PRD Section 12.8, LC-36): an SQLite file, bcrypt and invite codes.

Only used with LANDCHECK_AUTH=on. An account signs in with an email and password, with Google,
or both are kept apart: an email belongs to one account and one way of signing in.

- Passwords are stored only as bcrypt hashes. bcrypt adds a random salt to each hash.
- Creating an account needs an invite code. Codes are derived from LANDCHECK_INVITE_SEED, so
  anyone holding the seed can print them, and each code works once.

- Account IDs are random UUIDs (version 4). They say nothing about the order or time accounts
  were made, and an ID is never given out twice.
- The accounts file is created once, with `init`. The app never creates it: with sign-in on, it
  refuses to start without it, so a volume that is not mounted fails loudly instead of starting
  an empty store where every invite code works again.

Admin commands, reading the same settings as the app (.env or the environment):

    python -m landcheck.api.accounts init                         # create the accounts file once
    python -m landcheck.api.accounts invites --count 5            # codes 1 to 5, used or not
    python -m landcheck.api.accounts invites --start 6 --count 5  # codes 6 to 10
    python -m landcheck.api.accounts list
    python -m landcheck.api.accounts remove someone@example.com   # also ends its sessions
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import hmac
import re
import sqlite3
import sys
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

import bcrypt

# bcrypt's work factor. 12 takes roughly a quarter of a second per hash on a server CPU.
BCRYPT_ROUNDS = 12
MIN_PASSWORD_LENGTH = 10
# bcrypt reads only the first 72 bytes, so a longer password is refused, not cut short.
MAX_PASSWORD_BYTES = 72
MAX_NAME_LENGTH = 100
MAX_EMAIL_LENGTH = 254

MAX_INVITES = 9999
INVITE_CHECK_CHARS = 10
# Written like 0007-K3F9Q-ZT8WM. The number comes first, so a code can be checked on its own.
INVITE_PATTERN = re.compile(r"^(\d{4})([A-Z2-7]{%d})$" % INVITE_CHECK_CHARS)
# A plain shape check. Whether the address exists is not verified for password accounts.
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# Raised when the table changes. A file with another version is refused, never migrated silently.
SCHEMA_VERSION = 1
SCHEMA = """
CREATE TABLE accounts (
    -- A random UUID (version 4), so IDs are never reused and do not reveal how many accounts
    -- exist or when one was made. A removed account's old session cookie matches no one.
    id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36),
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT,
    google_sub TEXT UNIQUE,
    invite_number INTEGER NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    last_login_at TEXT,
    CHECK (password_hash IS NOT NULL OR google_sub IS NOT NULL)
);
"""


class AccountError(Exception):
    """A request the accounts store refuses. `code` is the API error code (PRD 12.7)."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class Account:
    id: str
    email: str
    name: str
    has_password: bool
    has_google: bool
    created_at: str
    last_login_at: str | None


def now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def new_account_id() -> str:
    return str(uuid.uuid4())


def is_account_id(value: object) -> bool:
    """True for an ID this store gives out: a version 4 UUID in its canonical text form."""
    if not isinstance(value, str):
        return False
    try:
        parsed = uuid.UUID(value)
    except ValueError:
        return False
    return parsed.version == 4 and str(parsed) == value


def create_database(path: Path) -> bool:
    """Creates the accounts file with an empty table. Returns False, changing nothing, if a file
    of this schema version is already there. Refuses any other existing file."""
    path = Path(path)
    if not path.parent.is_dir():
        raise AccountError("CONFIG", f"The folder for the accounts file does not exist: {path.parent}")
    if path.exists():
        Accounts(path)  # checks it is an accounts file of this version
        return False
    db = sqlite3.connect(path)
    try:
        with db:
            db.executescript(SCHEMA)
            db.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")
    finally:
        db.close()
    return True


# Passwords


def check_password_rules(password: str) -> None:
    if len(password) < MIN_PASSWORD_LENGTH:
        raise AccountError(
            "INVALID_PASSWORD", f"Use a password of at least {MIN_PASSWORD_LENGTH} characters."
        )
    if len(password.encode("utf-8")) > MAX_PASSWORD_BYTES:
        raise AccountError("INVALID_PASSWORD", "Use a shorter password (at most 72 bytes).")


def hash_password(password: str) -> str:
    check_password_rules(password)
    # Read at call time, so tests can lower the cost.
    salt = bcrypt.gensalt(rounds=BCRYPT_ROUNDS)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("ascii")


def password_matches(password: str, password_hash: str) -> bool:
    raw = password.encode("utf-8")
    if len(raw) > MAX_PASSWORD_BYTES:
        return False
    return bcrypt.checkpw(raw, password_hash.encode("ascii"))


_dummy_hash: str | None = None


def burn_password_check(password: str) -> None:
    """Spends the time of a real check, so an unknown email answers as slowly as a wrong
    password and the timing does not reveal which emails have accounts."""
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = bcrypt.hashpw(b"landcheck-dummy", bcrypt.gensalt(rounds=BCRYPT_ROUNDS)).decode()
    password_matches(password, _dummy_hash)


# Emails and names


def normalize_email(email: str) -> str:
    email = email.strip().lower()
    if len(email) > MAX_EMAIL_LENGTH or not EMAIL_PATTERN.fullmatch(email):
        raise AccountError("INVALID_EMAIL", "Enter a valid email address.")
    return email


def normalize_name(name: str) -> str:
    name = " ".join(name.split())
    if not name or len(name) > MAX_NAME_LENGTH:
        raise AccountError("INVALID_NAME", f"Enter your name (at most {MAX_NAME_LENGTH} characters).")
    return name


# Invite codes


def _invite_check(seed: str, number: int) -> str:
    digest = hmac.new(seed.encode("utf-8"), f"landcheck-invite:{number}".encode(), hashlib.sha256)
    return base64.b32encode(digest.digest()).decode("ascii")[:INVITE_CHECK_CHARS]


def invite_code(seed: str, number: int) -> str:
    """The invite code with this number. The same seed always gives the same codes."""
    if not 1 <= number <= MAX_INVITES:
        raise ValueError(f"Invite numbers go from 1 to {MAX_INVITES}.")
    check = _invite_check(seed, number)
    return f"{number:04d}-{check[:5]}-{check[5:]}"


def invite_number(seed: str, code: str) -> int | None:
    """The number of a valid code, or None. Spaces, dashes and case are ignored."""
    compact = re.sub(r"[\s-]", "", code).upper()
    match = INVITE_PATTERN.fullmatch(compact)
    if not match:
        return None
    number = int(match.group(1))
    if not 1 <= number <= MAX_INVITES:
        return None
    if not hmac.compare_digest(match.group(2), _invite_check(seed, number)):
        return None
    return number


# The store


class Accounts:
    """The accounts table in one SQLite file made by `create_database`. Each call opens its own
    connection, so the store can be used from FastAPI's worker threads."""

    def __init__(self, path: Path) -> None:
        self.path = Path(path)
        if not self.path.is_file():
            raise AccountError(
                "CONFIG",
                f"The accounts file does not exist: {self.path}. "
                "Create it once with: python -m landcheck.api.accounts init",
            )
        with self._connect() as db:
            version = db.execute("PRAGMA user_version").fetchone()[0]
            table = db.execute(
                "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'accounts'"
            ).fetchone()
        if version != SCHEMA_VERSION or table is None:
            raise AccountError(
                "CONFIG",
                f"{self.path} is not a Land Check accounts file of schema version "
                f"{SCHEMA_VERSION} (it has version {version}). Move it aside and run init.",
            )

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        # mode=rw never creates the file: only create_database does.
        db = sqlite3.connect(f"{self.path.resolve().as_uri()}?mode=rw", uri=True, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            with db:  # commits, or rolls back on an error
                yield db
        finally:
            db.close()

    @staticmethod
    def _account(row: sqlite3.Row | None) -> Account | None:
        if row is None:
            return None
        return Account(
            id=row["id"],
            email=row["email"],
            name=row["name"],
            has_password=row["password_hash"] is not None,
            has_google=row["google_sub"] is not None,
            created_at=row["created_at"],
            last_login_at=row["last_login_at"],
        )

    def get(self, account_id: str) -> Account | None:
        with self._connect() as db:
            return self._account(db.execute("SELECT * FROM accounts WHERE id = ?", (account_id,)).fetchone())

    def by_email(self, email: str) -> Account | None:
        with self._connect() as db:
            return self._account(db.execute("SELECT * FROM accounts WHERE email = ?", (email,)).fetchone())

    def by_google_sub(self, sub: str) -> Account | None:
        with self._connect() as db:
            return self._account(db.execute("SELECT * FROM accounts WHERE google_sub = ?", (sub,)).fetchone())

    def password_hash(self, email: str) -> tuple[Account, str | None] | None:
        with self._connect() as db:
            row = db.execute("SELECT * FROM accounts WHERE email = ?", (email,)).fetchone()
        if row is None:
            return None
        account = self._account(row)
        assert account is not None
        return account, row["password_hash"]

    def invite_used(self, number: int) -> bool:
        with self._connect() as db:
            return db.execute("SELECT 1 FROM accounts WHERE invite_number = ?", (number,)).fetchone() is not None

    def used_invites(self) -> dict[int, str]:
        with self._connect() as db:
            rows = db.execute("SELECT invite_number, email FROM accounts").fetchall()
        return {row["invite_number"]: row["email"] for row in rows}

    def create(
        self,
        *,
        email: str,
        name: str,
        invite: int,
        password_hash: str | None = None,
        google_sub: str | None = None,
    ) -> Account:
        """Adds an account. The email and the invite must both be unused."""
        stamp = now()
        account_id = new_account_id()
        try:
            with self._connect() as db:
                db.execute(
                    "INSERT INTO accounts (id, email, name, password_hash, google_sub,"
                    " invite_number, created_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (account_id, email, name, password_hash, google_sub, invite, stamp, stamp),
                )
        except sqlite3.IntegrityError as exc:
            # Two sign-ups racing for the same email or code. Report which one was taken.
            if self.by_email(email) is not None or (google_sub and self.by_google_sub(google_sub)):
                raise AccountError("ACCOUNT_EXISTS", "An account with this email already exists.") from exc
            if self.invite_used(invite):
                raise AccountError("INVALID_INVITE", "This invite code is not valid or was already used.") from exc
            raise
        account = self.get(account_id)
        assert account is not None
        return account

    def touch(self, account_id: str) -> None:
        with self._connect() as db:
            db.execute("UPDATE accounts SET last_login_at = ? WHERE id = ?", (now(), account_id))

    def all(self) -> list[Account]:
        with self._connect() as db:
            rows = db.execute("SELECT * FROM accounts ORDER BY created_at, email").fetchall()
        return [a for a in map(self._account, rows) if a is not None]

    def remove(self, email: str) -> bool:
        with self._connect() as db:
            return db.execute("DELETE FROM accounts WHERE email = ?", (email,)).rowcount > 0


# Admin commands


def main(argv: list[str] | None = None) -> int:
    from landcheck.api.config import Settings

    parser = argparse.ArgumentParser(prog="python -m landcheck.api.accounts", description=__doc__.split("\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("init", help="create the accounts file (once; safe to run again)")
    invites = commands.add_parser("invites", help="print invite codes and whether each is used")
    invites.add_argument("--start", type=int, default=1)
    invites.add_argument("--count", type=int, default=10)
    commands.add_parser("list", help="list the accounts")
    remove = commands.add_parser("remove", help="remove an account, which also ends its sessions")
    remove.add_argument("email")
    args = parser.parse_args(argv)

    settings = Settings()
    seed = settings.invite_seed.get_secret_value()
    if settings.accounts_db is None:
        print("LANDCHECK_ACCOUNTS_DB is not set.", file=sys.stderr)
        return 2
    try:
        if args.command == "init":
            created = create_database(settings.accounts_db)
            print(
                f"Created {settings.accounts_db}."
                if created
                else f"{settings.accounts_db} already exists. Nothing changed."
            )
            return 0
        store = Accounts(settings.accounts_db)
    except AccountError as exc:
        print(exc.message, file=sys.stderr)
        return 2

    if args.command == "invites":
        if not seed:
            print("LANDCHECK_INVITE_SEED is not set.", file=sys.stderr)
            return 2
        last = args.start + args.count - 1
        if args.count < 1 or args.start < 1 or last > MAX_INVITES:
            print(f"Invite numbers go from 1 to {MAX_INVITES}.", file=sys.stderr)
            return 2
        used = store.used_invites()
        for number in range(args.start, last + 1):
            status = f"used by {used[number]}" if number in used else "unused"
            print(f"{invite_code(seed, number)}  {status}")
    elif args.command == "list":
        for a in store.all():
            how = " and ".join(w for w, on in (("password", a.has_password), ("Google", a.has_google)) if on)
            print(f"{a.email}  {a.name}  {how}  created {a.created_at}  last sign-in {a.last_login_at or '-'}")
    else:
        if not store.remove(args.email.strip().lower()):
            print(f"No account for {args.email}.", file=sys.stderr)
            return 1
        print(f"Removed {args.email}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
