def test_decode_here_sample_polyline():
    from trips.domain.geometry import decode_flexible_polyline

    # Short real HERE flexible polyline prefix (Chicago area route).
    encoded = (
        "BGqlh8vCv8vknFhrCsCT79Bv5BoB7QATn9BTr2BA7fAzjBT7kBoBrnBAvMA7GU3XAzZAnaUr2BnBnuB7Bn9BnBvbT_OTzoBAnQArdAjwBA7GsErdA_EsE_gC"
    )
    coords = decode_flexible_polyline(encoded)
    assert len(coords) > 10
    assert 41.0 < coords[0][0] < 42.0
    assert -88.0 < coords[0][1] < -87.0