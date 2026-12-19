from trips.domain.ranking import RouteScore, build_recommendation_explanation, rank_routes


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


def test_explanation_includes_scorecard_and_decisive_factor():
    scores = [_score("B", severe=10), _score("A", severe=2)]
    exp = build_recommendation_explanation(scores, load_weight_lb=32_000, checkpoint_interval_mi=25)
    assert exp["winner_route_id"] == "A"
    assert exp["decisive_factor"]["criterion_key"] == "severe_mi"
    assert len(exp["route_ranking"]) == 2
    assert exp["inputs"]["here_vehicle_weight_kg"] > 0