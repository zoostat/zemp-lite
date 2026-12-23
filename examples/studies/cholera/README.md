# Cholera and the water companies

A complete study in Zeff: the comparison with which John Snow showed, in 1854, that cholera was carried by water. The data are his own printed tables.

## Run it

    zeff run scripts/1_houses.zeff
    zeff run scripts/2_two_epidemics.zeff
    zeff run scripts/3_shares.zeff
    zeff run scripts/4_snow_and_zeff.zeff

Each script stands alone, so they run in any order. They write the figures, the tables and the numbers that `paper/paper.typ` sets.

## The data

| File | Its source |
| --- | --- |
| `data/snow_1855_table_8.csv` | Snow (1855), table VIII: population, and deaths in the first seven weeks by water supply |
| `data/snow_1855_table_9.csv` | Snow (1855), table IX: houses and deaths by water company |
| `data/snow_1855_table_10.csv` | Snow (1855), table X: deaths in the next seven weeks by water supply |
| `data/snow_1855_table_12.csv` | Snow (1855), table XII: deaths in 1849 and 1854 in each sub-district |
| `data/snow_1856_table_6.csv` | Snow (1856), table VI: people supplied by each company, and deaths, in each sub-district |

John Snow, *On the Mode of Communication of Cholera*, second edition, London, 1855, and "Cholera and the Water Supply in the South Districts of London in 1854", *Journal of Public Health*, October 1856. Both are in the public domain. The tables were copied on 21 December 2026 from the texts at Project Gutenberg (numbers 72894 and 66507), and the book's were compared with the scan at the Internet Archive (b28985266). Every column of deaths adds up to the total Snow printed. Two populations are misprinted in his tables; they are kept here as he printed them and corrected in the scripts.

## Try this

1. In `2_two_epidemics.zeff`, keep the four places of the Lambeth Company. What happens to the estimate, and why did Snow treat them apart?
2. In `3_shares.zeff`, leave out Putney. Does the line move?
3. In `1_houses.zeff`, share out the 795 deaths whose water was not known between the two companies, as the known ones divide. How far do the rates change?
4. Rather than deaths for every 10,000 people, use the logarithm of the deaths in `2_two_epidemics.zeff`. Is the conclusion the same?
