from unittest.mock import MagicMock, patch

from trips.services.here_client import HereClient


@patch.object(HereClient, "_get")
def test_autosuggest_lookup_when_no_position(mock_get):
    mock_get.side_effect = [
        {
            "items": [
                {
                    "id": "here:cm:namedplace:123",
                    "resultType": "locality",
                    "title": "Dallas, TX",
                }
            ]
        },
        {"position": {"lat": 32.77, "lng": -96.79}},
    ]
    client = HereClient(api_key="test-key")
    items = client.autosuggest("Dallas")
    assert len(items) == 1
    assert items[0]["lat"] == 32.77
    assert items[0]["label"] == "Dallas, TX"
    assert mock_get.call_count == 2