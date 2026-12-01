from vefa_collector import USER_AGENT


def test_bot_kimligini_acikca_soyler() -> None:
    assert USER_AGENT.startswith("VefaArsiviBot/")


def test_tarayici_taklidi_ve_kisisel_bilgi_yok() -> None:
    assert "Mozilla" not in USER_AGENT
    assert "@" not in USER_AGENT
