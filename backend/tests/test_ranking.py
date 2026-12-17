from trips.domain.ranking import RouteScore, rank_routes


def _score(rid, severe=0, high=0, avg=0.5, time=3600, no_travel=0):
    return RouteScore(
        route_id=rid,
        no_travel_mi=no_travel,
        severe_mi=severe,
        high_mi=high,
        average_risk=avg,
        travel_time_seconds=time,
        payload={},
    )


def test_rank_by_severe_miles():
    winner, reason = rank_routes([_score("B", severe=10), _score("A", severe=2)])
    assert winner == "A"
    assert "Severe" in reason


def test_no_travel_worse_than_severe():
    winner, _ = rank_routes(
        [_score("A", severe=0, no_travel=5), _score("B", severe=100, no_travel=0)]
    )
    assert winner == "B"