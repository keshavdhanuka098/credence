import json
from pathlib import Path
from ..database import Business, Entity, Evidence, Series, Session, Transaction, migrate
from ..schemas import BusinessRecord, EvidenceRow

def seed():
    migrate()
    d = json.loads(Path(__file__).with_name("data.json").read_text(encoding="utf-8"))
    with Session.begin() as s:
        for b in d["businesses"]:
            BusinessRecord.model_validate(b)
            s.merge(Business(id=b["id"], data=b))
        for e in d["entities"]:
            s.merge(Entity(id=e["id"], data=e))
        s.flush()
        for e in d["evidence"]:
            EvidenceRow.model_validate(e)
            s.merge(Evidence(id=e["id"], business_id=e["businessId"], data=e))
        for name, points in d["trends"].items():
            s.merge(Series(id=name, data={"name": name, "points": points}))
        for t in d["links"]:
            s.merge(Transaction(id=t["id"], source=t["from"], target=t["to"], data=t))

if __name__ == "__main__":
    seed()
