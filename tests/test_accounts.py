"""The accounts store, passwords, invite codes and the admin commands (PRD 12.8)."""

import re
import sqlite3
import uuid

import pytest

from landcheck.api import accounts as store
from landcheck.api.accounts import (
    AccountError,
    Accounts,
    create_database,
    hash_password,
    is_account_id,
    invite_code,
    invite_number,
    main,
    password_matches,
)

SEED = "seed-" * 8


@pytest.fixture(autouse=True)
def fast_bcrypt(monkeypatch):
    monkeypatch.setattr(store, "BCRYPT_ROUNDS", 4)


# Invite codes


def test_invite_codes_come_from_the_seed():
    code = invite_code(SEED, 7)
    assert re.fullmatch(r"0007-[A-Z2-7]{5}-[A-Z2-7]{5}", code)
    assert invite_code(SEED, 7) == code
    assert invite_code(SEED, 8) != code
    assert invite_code("another-" * 5, 7) != code


@pytest.mark.parametrize("n", [1, 42, 9999])
def test_an_invite_code_gives_back_its_number(n):
    assert invite_number(SEED, invite_code(SEED, n)) == n


def test_an_invite_code_ignores_case_dashes_and_spaces():
    code = invite_code(SEED, 3)
    assert invite_number(SEED, f"  {code.lower().replace('-', ' ')} ") == 3


@pytest.mark.parametrize(
    "code",
    ["", "0007", "0000-AAAAA-AAAAA", "abcd-efghi-jklmn", "00007-AAAAA-AAAAA", "0007-AAAAA-AAAA1"],
)
def test_malformed_invite_codes_are_refused(code):
    assert invite_number(SEED, code) is None


def test_a_code_from_another_seed_or_with_another_number_is_refused():
    code = invite_code(SEED, 7)
    assert invite_number("another-" * 5, code) is None
    # The check part belongs to number 7, so it does not work with number 8.
    assert invite_number(SEED, "0008" + code[4:]) is None


@pytest.mark.parametrize("n", [0, 10000, -1])
def test_invite_numbers_stay_in_range(n):
    with pytest.raises(ValueError):
        invite_code(SEED, n)


# Passwords


def test_passwords_are_hashed_with_a_random_salt():
    first, second = hash_password("correct horse battery"), hash_password("correct horse battery")
    assert first.startswith("$2b$04$") and first != second
    assert password_matches("correct horse battery", first)
    assert password_matches("correct horse battery", second)
    assert not password_matches("correct horse batterY", first)


@pytest.mark.parametrize("password", ["", "123456789", "x" * 73, "ț" * 37])
def test_password_rules(password):
    with pytest.raises(AccountError) as raised:
        hash_password(password)
    assert raised.value.code == "INVALID_PASSWORD"


def test_a_password_over_72_bytes_never_matches():
    # bcrypt would ignore everything after byte 72, so such a password cannot be accepted.
    stored = hash_password("a" * 72)
    assert not password_matches("a" * 72 + "extra", stored)


# The store


def new_store(path):
    assert create_database(path)
    return Accounts(path)


def test_the_store_creates_finds_and_removes_accounts(tmp_path):
    accounts = new_store(tmp_path / "a.sqlite3")
    a = accounts.create(email="a@example.com", name="A", invite=1, password_hash=hash_password("long enough pw"))
    g = accounts.create(email="g@example.com", name="G", invite=2, google_sub="sub-1")
    assert accounts.by_email("A@EXAMPLE.COM") == a
    assert accounts.by_google_sub("sub-1") == g
    assert a.has_password and not a.has_google
    assert g.has_google and not g.has_password
    assert accounts.used_invites() == {1: "a@example.com", 2: "g@example.com"}
    assert accounts.remove("a@example.com")
    assert accounts.get(a.id) is None
    assert not accounts.remove("a@example.com")


def test_the_store_refuses_a_second_account_for_an_email_or_an_invite(tmp_path):
    accounts = new_store(tmp_path / "a.sqlite3")
    accounts.create(email="a@example.com", name="A", invite=1, google_sub="sub-1")
    with pytest.raises(AccountError) as raised:
        accounts.create(email="A@example.com", name="B", invite=2, google_sub="sub-2")
    assert raised.value.code == "ACCOUNT_EXISTS"
    with pytest.raises(AccountError) as raised:
        accounts.create(email="b@example.com", name="B", invite=1, google_sub="sub-2")
    assert raised.value.code == "INVALID_INVITE"


def test_an_account_needs_a_password_or_google(tmp_path):
    accounts = new_store(tmp_path / "a.sqlite3")
    with pytest.raises(Exception):
        accounts.create(email="a@example.com", name="A", invite=1)


# Admin commands


@pytest.fixture
def no_db(monkeypatch, tmp_path):
    """The settings point at an accounts file that does not exist yet."""
    db = tmp_path / "accounts.sqlite3"
    monkeypatch.setenv("LANDCHECK_ACCOUNTS_DB", str(db))
    monkeypatch.setenv("LANDCHECK_INVITE_SEED", SEED)
    return db


@pytest.fixture
def env(no_db):
    assert create_database(no_db)
    return no_db


def test_the_invites_command_prints_codes_and_which_are_used(env, capsys):
    Accounts(env).create(email="a@example.com", name="A", invite=2, google_sub="sub-1")
    assert main(["invites", "--count", "3"]) == 0
    lines = capsys.readouterr().out.splitlines()
    assert lines == [
        f"{invite_code(SEED, 1)}  unused",
        f"{invite_code(SEED, 2)}  used by a@example.com",
        f"{invite_code(SEED, 3)}  unused",
    ]
    assert main(["invites", "--start", "9999", "--count", "2"]) == 2


def test_the_list_and_remove_commands(env, capsys):
    Accounts(env).create(email="a@example.com", name="A", invite=1, google_sub="sub-1")
    assert main(["list"]) == 0
    assert "a@example.com  A  Google" in capsys.readouterr().out
    assert main(["remove", "A@example.com"]) == 0
    assert Accounts(env).by_email("a@example.com") is None
    assert main(["remove", "a@example.com"]) == 1


# Account IDs and the accounts file (UUIDs, the init command)


def test_account_ids_are_random_version_4_uuids(tmp_path):
    accounts = new_store(tmp_path / "a.sqlite3")
    made = [
        accounts.create(email=f"u{i}@example.com", name="U", invite=i, google_sub=f"s{i}")
        for i in range(1, 6)
    ]
    ids = [a.id for a in made]
    assert all(is_account_id(i) and uuid.UUID(i).version == 4 for i in ids)
    assert len(set(ids)) == 5
    assert accounts.get(ids[2]) == made[2]
    # Listed by creation, not by ID, and the IDs carry no order.
    assert [a.email for a in accounts.all()] == [a.email for a in made]


@pytest.mark.parametrize(
    "value",
    [1, True, None, "1", "not-a-uuid", str(uuid.uuid1()), str(uuid.uuid4()).upper(), uuid.uuid4().hex],
)
def test_only_canonical_version_4_uuids_are_account_ids(value):
    assert not is_account_id(value)


def test_the_store_never_creates_the_file(tmp_path):
    path = tmp_path / "a.sqlite3"
    with pytest.raises(AccountError, match="accounts init"):
        Accounts(path)
    assert not path.exists()


def test_create_database_runs_once_and_keeps_the_accounts(tmp_path):
    path = tmp_path / "a.sqlite3"
    assert create_database(path)
    Accounts(path).create(email="a@example.com", name="A", invite=1, google_sub="sub-1")
    assert not create_database(path)
    assert Accounts(path).by_email("a@example.com") is not None
    with pytest.raises(AccountError, match="does not exist"):
        create_database(tmp_path / "missing" / "a.sqlite3")


def test_an_accounts_file_of_another_schema_is_refused(tmp_path):
    # The integer-ID table of the first sign-in draft, before UUIDs.
    path = tmp_path / "old.sqlite3"
    db = sqlite3.connect(path)
    db.execute("CREATE TABLE accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT)")
    db.commit()
    db.close()
    for open_it in (Accounts, create_database):
        with pytest.raises(AccountError, match="schema version 1"):
            open_it(path)


def test_the_init_command_creates_the_file_once(no_db, capsys):
    assert main(["list"]) == 2
    assert "accounts init" in capsys.readouterr().err
    assert not no_db.exists()
    assert main(["init"]) == 0
    assert "Created" in capsys.readouterr().out
    assert main(["init"]) == 0
    assert "already exists" in capsys.readouterr().out
    assert main(["list"]) == 0
