# The skills missions used, on the space graph

The Context Server stays the master for how a step is done. The graph holds a copy of a skill once a saved mission used it, so a question can go
from a law to a skill to the decisions it led to and where they were made. Code: `server/skill-links.js`. Tests: `server/test-skills.js`.

    (l:Law)<-[:RESTS_ON]-(k:Skill)<-[:GUIDED_BY]-(step:Event)-[:HAPPENS_AT]->(p:Place)
                                                 (step)-[:CHECKED_BY]->(:Evaluation)-[:BASED_ON]->(:Law)

| Link | Written when | Not written when |
|---|---|---|
| `GUIDED_BY` | the agent named that skill for that step | the skill was not open to it at that step, or no source holds the skill's text; both are listed |
| `CHECKED_BY` | the law check has the number of the step in its id | never guessed: a check without that number stays without the link |
| `RESTS_ON` | words in the skill's label or description state what the law states; `evidence` holds the words, `because` says why they mean that law | nothing in its words does, a denial stands before them in their sentence or right after them ("no gravity assist"; this can leave out a law that belongs there), or the skill is from a field where they mean something else. The table of words is `WORDS` in the code. Within these fields a phrase with a second meaning can still mislead, so the words are on the link for anyone to judge |

There is no link from a skill to a place. A skill holds anywhere, whatever place its text gives as an example, and the step has the place it was used at.

## What a link says about itself

`GUIDED_BY` carries `named_by` (the agent), `was_open` (yes, or not recorded), `was_open_from`, `text_from` and `linked_at`. From 1.5.0 each step also holds
`skills_open`, the skills that were in front of the agent. For older missions the flight's file is flown again and tells the same. For a page flight the
rule of the save does: it takes no skill that Claude was not shown. A name the record holds for the whole mission and for no step is linked from the
mission, with `level` saying so.

## What a copy says about itself

`skill_id`, `name`, `how`, `topic`, `concept`, the two agents, `copy_of`, `copied_from` (with the version), `copied_at` and `text_sha256`. The id is
`skill:<skill_id>@<first 8 of the fingerprint>`: one node is one wording. When the master changes, `link-skills` sets `out_of_date` on the old copy and leaves its
words alone, because old decisions were made on them. A new flight brings the new wording in as a node of its own. `on_context_server` is
true for a copy taken from the Context Server; `link-skills` sets it to false when the server doesn't have the skill, because its topic is not deployed
yet or because it was taken off. A copy whose master was taken off is out of date too.

An older flight whose file is gone gets a copy from the version it used, if the graph holds one. Otherwise it gets today's words, `text_from` says that
they may be newer than the decision, and `link-skills` lists it. A skill that only the program's own topics hold gets the words of the topic in this version, said and listed the same way.

`was_open` stays what it was when the link was made. So before the yes, `link-skills` says how many links will say "not recorded", for which mission and why: the
flight's file is not here, can't be read, or can't be flown again. A missing or damaged file is put back first. A flight that can't be flown again has a good file: then the map or the program changed since.

## What stays as it was

A saved record is never changed: no property, no link, no fingerprint. `skills_used` on the mission is still the list of names. Copies carry the label
`SavedRecord`, so loading the map again keeps them, and `load.js` puts their links to the laws back from `links_json`. An older `load.js` drops them;
`link-skills` puts them back. No tool of the mission program shows an
agent a Skill node, so a pilot still can't take the "how" from Neo4j. A general Neo4j tool, outside this program, can read them. From 1.5.0 the program turns down a step that names a skill that is not open; before, it wrote
down whatever was named.
