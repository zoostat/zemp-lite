# Small classes in Tennessee

A complete study in Zeff: Project STAR, the experiment that put 11,600 pupils into small and regular classes by lot between 1985 and 1989, with the main results of Alan Krueger (1999) worked again from the published records.

## Run it

    zeff run scripts/1_the_experiment.zeff
    zeff run scripts/2_the_scores.zeff
    zeff run scripts/3_class_size.zeff
    zeff run scripts/4_afterwards.zeff

Each script stands alone, so they run in any order. They write the figures, the tables and the numbers that `paper/paper.typ` sets.

## The data

| File | Its source |
| --- | --- |
| `data/pupils.csv` | One row for each of 11,601 pupils: sex, race, year of birth, and whether a college entrance test was taken |
| `data/years.csv` | One row for each pupil and grade: school, teacher, kind and size of class, free lunch, three test scores, and three facts about the teacher |

Both are cut from the file `STAR_Students` of *Tennessee's Student Teacher Achievement Ratio (STAR) project*, by C. M. Achilles, Helen Pate Bain, Fred Bellott, Jayne Boyd-Zaharias, Jeremy Finn, John Folger, John Johnston and Elizabeth Word, Harvard Dataverse, 2008, doi:10.7910/DVN/SIWH9F, which is in the public domain (CC0 1.0). It was fetched on 21 December 2026. No value was changed. `data/make_data.zeff` shows how the two tables were cut, and is not needed to run the study.

The codes: `grade` 0 is kindergarten. `class_type` is 1 small, 2 regular, 3 regular with an aide. `gender` is 1 boy, 2 girl. `race` is 1 white, 2 Black, 3 Asian, and higher numbers for the few others. `free_lunch` is 1 with free or cheaper lunch, 2 without. `college_test` is 1 if a test was taken.

## Try this

1. In `2_the_scores.zeff`, cluster the errors by school and not by class. Which way do they move, and which would you report?
2. In `2_the_scores.zeff`, take reading alone and then mathematics alone. Where does a small class help more?
3. In `3_class_size.zeff`, keep only the pupils who were in the project from kindergarten. Does the gain grow from grade to grade now?
4. In `4_afterwards.zeff`, keep only the pupils born in the year that most were. How near do you come to the shares of Krueger and Whitmore, and why?
