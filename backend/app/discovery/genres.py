"""Explicit IT/EN genre aliases, v1; never invents provider metadata."""
GROUPS=[{'action','azione'},{'adventure','avventura'},{'animation','animazione'},{'comedy','commedia'},
 {'crime','crimine'},{'documentary','documentario'},{'drama','dramma'},{'family','famiglia'},
 {'fantasy'},{'history','storia','storico'},{'horror'},{'music','musica'},{'mystery','mistero'},
 {'romance','romantico','romantici'},{'science fiction','fantascienza','sci-fi'},{'thriller'},
 {'war','guerra'},{'western'},{'kids','bambini'}]


def genre_keys(value):
    value=value.strip().casefold()
    if value=='action & adventure':return {'action','adventure'}
    if value=='sci-fi & fantasy':return genre_keys('science fiction')|genre_keys('fantasy')
    for group in GROUPS:
        if value in group:return {sorted(group)[0]}
    return {value}


def matching_name(value,known):
    exact=next((name for name in known if name.casefold()==value.casefold()),None)
    return exact or next((name for name in known if genre_keys(value)&genre_keys(name)),None)
