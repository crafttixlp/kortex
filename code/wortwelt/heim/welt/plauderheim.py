"""Das Zimmer mit Plätzen und Gefühlen (daheim.py), in dem auch gesprochen wird (plaudern.py)."""
from daheim import Daheim
from plaudern import Plaudern


class Plauderheim(Plaudern, Daheim):
    pass
