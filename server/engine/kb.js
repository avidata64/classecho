'use strict';
/*
 * Concept knowledge base for a Class 5 fractions unit (PROTOTYPE LOGIC, not an AI model).
 *
 * Everything the app "knows" is in this file, in plain data:
 *   - aliases      : words that make an observation get tagged with this concept
 *   - steps        : per rubric step (explain / example / apply / spot), a bank of questions
 *                    and the "key ideas" (regex patterns) we look for in the child's answer
 *   - misconceptions: known wrong ideas, the pattern that reveals them, a probing question
 *   - clarify      : questions the teacher can ask right after an observation
 * The teacher can inspect all of it in the app (Rubric tab -> Knowledge base).
 */

const idea = (label, re, weight = 1) => ({ label, re, weight });
const Q = (level, text, extra = {}) => ({ level, text, ...extra });

// "not add the bottoms" etc. -> a negated mention is NOT evidence of the misconception.
const NEG_ADD = /\b(not|never|n't|instead of|rather than|can'?t|cannot|don'?t|do not|no need to|wrong to)\b[^.]{0,15}\b(add|adding|added|plus)/i;

const DEFAULT_STEPS = [
  { id: 'explain', label: 'Explain it', hint: 'Can the child explain the idea in their own words?', enabled: true, weight: 1 },
  { id: 'example', label: 'Give an example', hint: 'Can the child come up with their own example?', enabled: true, weight: 1 },
  { id: 'apply', label: 'Apply it', hint: 'Can the child use the idea to solve something?', enabled: true, weight: 1.5 },
  { id: 'spot', label: 'Spot the mistake', hint: 'Can the child find and fix a wrong claim?', enabled: true, weight: 1.5 },
];

const concepts = [
  /* ------------------------------------------------------------------ 1 */
  {
    id: 'part_whole',
    name: 'Fraction as part of a whole',
    weak: [/\bfractions?\b/, /\bnumerators?\b/, /\bdenominators?\b/],
    aliases: [/\bequal parts?\b/, /\bshaded\b/, /\b(pizza|roti|chapati|slice|pieces?)\b/, /\bpart of (a|the) whole\b/, /\bparts? of\b/, /\b(half|quarter)\b/],
    clarify: {
      struggled: [
        'Ask: "Show me with a drawing what 3/4 looks like. Where is the 3, where is the 4?"',
        'Ask: "If I cut a roti into 4 pieces of different sizes, is each piece 1/4?"',
        'Ask: "Which number tells how many pieces the whole is cut into?"',
      ],
      succeeded: [
        'Ask: "Can you draw 5/8 for me and tell me what the 8 means?"',
        'Ask: "Can you think of a fraction from your own life, like sharing food?"',
      ],
    },
    steps: {
      explain: {
        ideas: [
          idea('Mentions equal parts', /equal\s+(parts?|pieces?|shares?)|same\s+size|divided\s+equally|split\s+equally|barabar/, 2),
          idea('Links the bottom number to the total parts / the whole', /(bottom|lower|denominator)[^.]{0,40}(total|whole|all|equal|parts|divided|cut)|(total|all)\s+(the\s+)?(equal\s+)?(parts|pieces)|out of/, 1),
          idea('Links the top number to the parts taken / shaded', /(top|upper|numerator)[^.]{0,40}(taken|shaded|coloured|colored|eaten|selected|have|how many|number of)|shaded|coloured|colored|eaten|taken/, 1),
        ],
        questions: [
          Q('core', 'What does the fraction 3/4 tell us? Say it in your own words.'),
          Q('easy', 'I cut a roti into 4 equal pieces and eat 3. What fraction did I eat, and what does each of the two numbers mean?'),
        ],
      },
      example: {
        ideas: [
          idea('Uses a real object or situation', /pizza|roti|chapati|chocolate|cake|apple|orange|mango|paper|ribbon|rope|glass|cup|water|class|girls|boys|bar|laddoo|ladoo|rangoli|sweets?|biscuit/, 1),
          idea('Names an actual fraction (like 2/5)', /\b\d\/\d+\b/, 2),
          idea('Says what the numbers stand for', /equal|total|out of|parts?|pieces?|shaded|ate|eaten|taken|left/, 1),
        ],
        questions: [
          Q('core', 'Tell me a fraction from your own life, something you shared or cut. What are the numbers?'),
          Q('easy', 'Think of sharing a chocolate bar with friends. Can you tell me a fraction of it?'),
        ],
      },
      apply: {
        ideas: [idea('Gives a correct fraction', /\b\d\/\d+\b/, 1)],
        questions: [
          Q('core', 'A chocolate bar has 8 equal pieces. You eat 3. What fraction have you eaten, and what fraction is left?', {
            ideas: [idea('Eaten: 3/8', /\b3\/8\b/, 2), idea('Left: 5/8', /\b5\/8\b/, 2)],
          }),
          Q('core', 'In a class of 10 children, 4 are girls. What fraction of the class are girls?', {
            ideas: [idea('Girls: 4/10 (or 2/5)', /\b4\/10\b|\b2\/5\b/, 4)],
          }),
          Q('easy', 'A pizza is cut into 4 equal slices and 1 slice is eaten. What fraction is eaten?', {
            ideas: [idea('Eaten: 1/4', /\b1\/4\b/, 4)],
          }),
        ],
      },
      spot: {
        ideas: [
          idea('Says the claim is wrong', /\b(no|not right|not correct|wrong|incorrect|nahi|galat)\b/, 2),
          idea('Names the problem: parts must be equal / out of the whole', /un\s*equal|not\s+(the\s+)?(same|equal)|different\s+size|equal\s+parts|out of|whole|total/, 2),
        ],
        questions: [
          Q('core', 'A friend cuts a paper into 4 pieces of very different sizes, shades one piece and says "this is 1/4". Is she right? Why or why not?', {
            wrong: [{ id: 'unequal_ok', re: /\b(yes|right|correct)\b(?![^.]{0,30}(un\s*equal|not equal|different|but))/ }],
          }),
          Q('core', 'Someone says "3/5 means 3 parts and 5 parts". What is wrong with that?'),
        ],
      },
    },
    misconceptions: [
      { id: 'unequal_ok', label: 'Thinks the parts do not have to be equal', re: /(any|different|whatever)\s+(size|sizes)[^.]{0,25}(ok|fine|count)|doesn'?t matter[^.]{0,15}size/, probe: 'Show a bar cut into uneven pieces and ask: "Is every piece 1/4? How can we check?"', reteach: 'Fold paper into truly equal parts and compare with uneven cuts.' },
      { id: 'two_separate_numbers', label: 'Reads a fraction as two separate numbers (3 parts and 5 parts)', re: /\b\d\s*(parts?\s+)?and\s+\d\s+parts?|three parts and five/, probe: 'Ask: "What is the whole here? Is the 5 a number of parts we take or a number of parts the whole is cut into?"', reteach: 'Use the "out of" reading: 3 out of 5 equal parts.' },
    ],
  },

  /* ------------------------------------------------------------------ 2 */
  {
    id: 'equivalent',
    name: 'Equivalent fractions',
    aliases: [/\bequivalent\b/, /\bsame value\b/, /\bsimplif/, /\bsimplest form\b/, /\blowest terms?\b/, /\bmultipl(y|ied|ying)\b[^.]{0,20}\b(top|bottom|both)\b/, /\bequal fractions?\b/, /\b1\/2\b[^.]{0,15}\b2\/4\b/],
    clarify: {
      struggled: [
        'Ask: "Is half a roti the same as 2 out of 4 pieces of the same roti? How do you know?"',
        'Ask: "What did you do to the top number and what to the bottom number?"',
        'Ask: "Can you fold a paper to show 1/2 and 2/4?"',
      ],
      succeeded: [
        'Ask: "Can you find three fractions equal to 2/3 and tell me your method?"',
        'Ask: "Does it work if I only multiply the top number? Why not?"',
      ],
    },
    steps: {
      explain: {
        ideas: [
          idea('Says they name the same amount / value', /same\s+(amount|value|size|part|quantity)|equal\s+(value|amount)|equivalent|different\s+names?|looks?\s+different/, 2),
          idea('Mentions multiplying or dividing BOTH numbers by the same number', /(multipl|divid|times)[^.]{0,35}(both|top\s+and\s+(the\s+)?bottom|numerator\s+and\s+(the\s+)?denominator|same\s+number)/, 2),
          idea('Mentions the same whole', /same\s+(whole|roti|pizza|bar|paper)|of\s+the\s+same/, 1),
        ],
        questions: [
          Q('core', 'Why do we say 1/2 and 2/4 are equivalent fractions?'),
          Q('easy', 'If you eat 1/2 of a roti, or 2/4 of the same roti, do you eat the same amount? How do you know?'),
        ],
      },
      example: {
        ideas: [
          idea('Gives two fractions', /\b\d\/\d+\b[^.]{0,40}\b\d\/\d+\b/, 2),
          idea('Says they are equal', /=|equal|same|equivalent/, 1),
          idea('Describes how they got it', /(multipl|divid|times|double|doubled|halve)/, 1),
        ],
        questions: [
          Q('core', 'Tell me another fraction that is equal to 2/3, and how you found it.'),
          Q('easy', 'Can you give me a fraction that is equal to 1/2?'),
        ],
      },
      apply: {
        ideas: [idea('Gives a fraction', /\b\d+\/\d+\b/, 1)],
        questions: [
          Q('core', 'Fill in the blank: 3/4 = ?/12.', { ideas: [idea('Answer 9/12 (or 9)', /\b9\/12\b|\b(is|=|answer)\s*9\b|^\s*9\s*$/, 4)] }),
          Q('core', 'Write 6/8 in its simplest form.', { ideas: [idea('Answer 3/4', /\b3\/4\b/, 4)] }),
          Q('easy', 'Fill in the blank: 1/2 = ?/4.', { ideas: [idea('Answer 2/4 (or 2)', /\b2\/4\b|\b(is|=|answer)\s*2\b|^\s*2\s*$/, 4)] }),
        ],
      },
      spot: {
        ideas: [
          idea('Says the claim is wrong', /\b(no|not right|not correct|wrong|incorrect|nahi|galat)\b/, 2),
          idea('Explains: multiply (not add) both by the same number', /(multipl|times)|not\s+(add|adding)|(add|adding)[^.]{0,20}(not|wrong|doesn'?t)/, 2),
        ],
        questions: [
          Q('core', 'Ravi says 2/5 is equal to 4/7 because he added 2 to the top and 2 to the bottom. Is he right?'),
          Q('core', 'Meena says 4/8 and 1/2 cannot be the same because the numbers are different. Is she right?', {
            ideas: [idea('Says Meena is wrong', /\b(no|not right|not correct|wrong|incorrect|nahi|galat)\b/, 2), idea('Says they are the same amount / divide both by 4', /same|equal|equivalent|divid|÷|half/, 2)],
          }),
        ],
      },
    },
    misconceptions: [
      { id: 'additive_equivalence', label: 'Adds the same number to top and bottom to make an equivalent fraction', re: /(add|added|adding|plus)\b[^.]{0,12}\b(same|2|1|3)\b[^.]{0,20}(top|bottom|both)|(add|added|adding)\b[^.]{0,20}(top|bottom|both)/, unless: NEG_ADD, probe: 'Ask: "Start with 1/2 and add 1 to the top and bottom. You get 2/3. Is 2/3 the same as 1/2? Draw both."', reteach: 'Fold-and-compare strips: show that multiplying both numbers keeps the amount; adding does not.' },
      { id: 'numbers_must_match', label: 'Thinks fractions with different numbers cannot be equal', re: /numbers?\s+(are|is)\s+different[^.]{0,30}(not|can'?t)|different\s+numbers[^.]{0,25}(not|can'?t)\s+(be\s+)?(the\s+)?(same|equal)/, probe: 'Ask: "Is 1/2 of a roti the same amount as 2/4 of the same roti? Show me."', reteach: 'Show two strips of equal length cut differently.' },
    ],
  },

  /* ------------------------------------------------------------------ 3 */
  {
    id: 'compare',
    name: 'Comparing fractions',
    aliases: [/\bcompar(e|ing|ison)\b/, /\b(bigger|larger|greater|smaller)\b/, /\bwhich (is )?(more|less|bigger|greater)\b/, /\b(ascending|descending)\b/, /\border(ing)?\b[^.]{0,15}fractions?/, /\bless than\b|\bmore than\b/],
    clarify: {
      struggled: [
        'Ask: "Which is bigger, 1/4 of a roti or 1/8 of the same roti? Draw it."',
        'Ask: "When the bottom numbers are the same, what do you look at?"',
        'Ask: "What happens to the size of each piece when the bottom number gets bigger?"',
      ],
      succeeded: [
        'Ask: "How would you compare 2/3 and 3/4 without drawing?"',
        'Ask: "Can you put 1/2, 1/4 and 3/4 in order and tell me how you decided?"',
      ],
    },
    steps: {
      explain: {
        ideas: [
          idea('Same denominator: compare the numerators', /same\s+(denominator|bottom)[^.]{0,50}(top|numerator|bigger|larger|greater|more)/, 2),
          idea('Different denominators: make them the same / use equivalent fractions', /(common|same|equal)\s+(denominator|bottom)|equivalent|make[^.]{0,20}same|lcm/, 2),
          idea('Bigger denominator means smaller pieces', /(smaller|tiny|small)\s+(pieces?|parts?)|(bigger|larger|more)\s+(denominator|bottom|parts)[^.]{0,30}(smaller|less)/, 1),
        ],
        questions: [
          Q('core', 'How would you decide which is bigger: 2/5 or 3/5? And what about 1/3 or 1/5?'),
          Q('easy', 'Which is more roti: 1/2 or 1/4 of the same roti? How do you know?'),
        ],
      },
      example: {
        ideas: [
          idea('Gives two fractions', /\b\d\/\d+\b[^.]{0,40}\b\d\/\d+\b/, 2),
          idea('Says which is greater/smaller', /(bigger|larger|greater|smaller|less|more|>|<)/, 1),
          idea('Gives a reason', /because|since|as\b|so\b/, 1),
        ],
        questions: [
          Q('core', 'Give me two fractions, tell me which one is greater, and how you know.'),
          Q('easy', 'Give me two fractions with the same bottom number and tell me which one is bigger.'),
        ],
      },
      apply: {
        ideas: [idea('Gives an answer', /\b\d\/\d+\b/, 1)],
        questions: [
          Q('core', 'Which is greater: 2/3 or 3/4? Show how you decide.', {
            ideas: [idea('Chooses 3/4', /\b3\/4\b[^.]{0,25}(greater|bigger|larger|more)|(greater|bigger|larger|more)[^.]{0,25}\b3\/4\b|\b3\/4\b\s*(>|is)/, 3), idea('Uses a common denominator (12) or equivalent fractions', /\b(12|9\/12|8\/12)\b|common|equivalent/, 1)],
          }),
          Q('core', 'Put these in order from smallest to largest: 1/2, 1/4, 3/4.', {
            ideas: [idea('Order 1/4, 1/2, 3/4', /1\/4[^.]{0,12}1\/2[^.]{0,12}3\/4/, 4)],
          }),
          Q('easy', 'Which is greater: 3/8 or 5/8?', { ideas: [idea('Chooses 5/8', /\b5\/8\b[^.]{0,25}(greater|bigger|larger|more)|(greater|bigger|larger|more)[^.]{0,25}\b5\/8\b|\b5\/8\b\s*(>|is|$)|^\s*5\/8\s*$/, 4)] }),
        ],
      },
      spot: {
        ideas: [
          idea('Says the claim is wrong', /\b(no|not right|not correct|wrong|incorrect|nahi|galat)\b/, 2),
          idea('Explains: bigger bottom number = smaller pieces', /(smaller|tiny|small)\s+(pieces?|parts?)|more\s+(pieces|parts)[^.]{0,20}smaller|cut\s+into\s+more/, 2),
        ],
        questions: [
          Q('core', 'Tina says 1/8 is bigger than 1/4 because 8 is bigger than 4. Is she right?'),
          Q('core', 'Sam compares 3/7 and 3/5. He says 3/7 is bigger because 7 is bigger than 5. Is he right?'),
        ],
      },
    },
    misconceptions: [
      { id: 'big_denominator_bigger', label: 'Thinks a bigger denominator means a bigger fraction', re: /(8|7|bigger|larger|greater)\s+(denominator|bottom|number)[^.]{0,20}(so|means|is)[^.]{0,15}(bigger|larger|greater)|because\s+\d+\s+is\s+(bigger|more|greater)\s+than\s+\d+|\byes\b[^.]{0,40}(8|7)\s+is\s+(bigger|more|greater)/, unless: /\b(not|n't|smaller pieces|smaller)\b/, probe: 'Ask: "Cut one roti into 4 and another into 8. Which pieces are bigger?"', reteach: 'Fraction strips: line up 1/2, 1/4, 1/8 and see pieces get smaller as the bottom grows.' },
      { id: 'numerators_only', label: 'Compares only the numerators when denominators differ', re: /(only|just)\s+(look|compare|see)[^.]{0,15}(top|numerator)|(compare|look at)\s+(the\s+)?(tops?|numerators?)\s+(only|first)/, probe: 'Ask: "Is 2/9 bigger than 1/2 because 2 is bigger than 1? Draw both."', reteach: 'Always check the size of the pieces (the denominator) before comparing counts.' },
    ],
  },

  /* ------------------------------------------------------------------ 4 */
  {
    id: 'add_unlike',
    name: 'Adding fractions (including different denominators)',
    weak: [/\bdenominators?\b/, /\bfractions?\b/],
    aliases: [/\badd(ing|ition|ed)?\b/, /\bdifferent (denominators?|bottoms?)\b/, /\bsolved\b[^.]{0,20}\bsums?\b/, /\bsums?\b/, /\bplus\b/, /\bdifferent denominators?\b/, /\bunlike (fractions|denominators?)\b/, /\bcommon denominators?\b/, /\blcm\b/, /\b\d\/\d+\s*\+\s*\d\/\d+/, /\bfroze\b[^.]{0,30}\bdenominators?\b/],
    clarify: {
      struggled: [
        'Ask: "What is the first thing you would do with 1/2 + 1/3? Why can\'t we add straight away?"',
        'Ask: "Can you write 1/2 and 1/3 with the same bottom number? What number could it be?"',
        'Ask: "If I add 2/7 + 3/7, what do I do with the bottom numbers?"',
      ],
      succeeded: [
        'Ask: "How did you decide what the common denominator should be?"',
        'Ask: "Try 3/4 + 1/6. What will your common denominator be?"',
      ],
    },
    steps: {
      explain: {
        ideas: [
          idea('Says denominators must be the same / common before adding', /(same|common|equal|like)\s+(denominators?|bottoms?)|make\s+(the\s+)?(denominators?|bottoms?|them)\s+(the\s+)?(same|equal)|equivalent fractions|\blcm\b|lowest common/, 2),
          idea('Adds only the numerators; denominator stays', /(add|adding|plus|sum)\b[^.]{0,25}\b(tops?|numerators?)|(denominator|bottom)s?\s+(stays?|remains?|is the same|does ?n'?t change|keep)|keep\s+(the\s+)?(denominator|bottom)/, 2),
          idea('Gives a reason: pieces must be the same size', /same\s+(size|sized|kind|type)|equal\s+(parts|pieces)|(can'?t|cannot|not)\b[^.]{0,30}\badd\b[^.]{0,30}(different|unlike)/, 1),
        ],
        questions: [
          Q('core', 'Why can\'t we just add the tops and the bottoms of 1/2 and 1/3? What do we do instead?'),
          Q('easy', 'To add 2/7 + 3/7, what do you do with the top numbers, and what happens to the bottom number?'),
        ],
      },
      example: {
        ideas: [
          idea('Writes an addition of two fractions', /\b\d\/\d+\s*(\+|plus|and)\s*\d\/\d+/, 2),
          idea('Names a common denominator or equivalent fractions', /(common|same)\s+(denominator|bottom)|equivalent|\blcm\b|make[^.]{0,15}same/, 2),
          idea('Gives a result', /(=|equals?|is|answer)\s*\d+\/\d+/, 1),
        ],
        questions: [
          Q('core', 'Make up an addition problem with two different denominators and tell me how you would solve it.'),
          Q('easy', 'Tell me a small story where you eat part of a roti twice. Which fractions would you add?'),
        ],
      },
      apply: {
        ideas: [idea('Gives a fraction answer', /\b\d+\/\d+\b/, 1)],
        questions: [
          Q('core', 'What is 1/2 + 1/3? Tell me how you worked it out.', {
            ideas: [idea('Correct sum 5/6', /\b5\/6\b/, 3), idea('Used 6 as the common denominator', /\b6\b[^.]{0,25}(common|denominator|bottom|same)|(common|denominator|bottom|same)[^.]{0,25}\b6\b|3\/6[^.]{0,15}2\/6|2\/6[^.]{0,15}3\/6/, 1)],
            wrong: [{ id: 'add_across', re: /\b2\/5\b/ }, { id: 'numerators_not_scaled', label: 'Found a common denominator (6) but did not scale the numerators (2/6)', re: /(=|equals?|is|answer)\s*2\/6\b/, probe: 'You found 6 as the common denominator, nice. What does 1/2 become when the bottom is 6? How many sixths is that?', reteach: 'Practise rewriting a fraction with a new denominator (1/2 = ?/6) before adding.' }],
          }),
          Q('core', 'What is 3/4 + 1/6?', {
            ideas: [idea('Correct sum 11/12', /\b11\/12\b/, 3), idea('Used 12 as the common denominator', /\b12\b[^.]{0,25}(common|denominator|bottom|same)|(common|denominator|bottom|same)[^.]{0,25}\b12\b|9\/12[^.]{0,15}2\/12|2\/12[^.]{0,15}9\/12/, 1)],
            wrong: [{ id: 'add_across', re: /\b4\/10\b/ }],
          }),
          Q('easy', 'What is 2/7 + 3/7?', {
            ideas: [idea('Correct sum 5/7', /\b5\/7\b/, 4)],
            wrong: [{ id: 'add_across', re: /\b5\/14\b/ }],
          }),
        ],
      },
      spot: {
        ideas: [
          idea('Says the answer is wrong', /\b(no|not right|not correct|wrong|incorrect|nahi|galat|mistake)\b/, 2),
          idea('Explains: denominators are not added / must be made common', /(denominator|bottom)s?[^.]{0,30}(not|shouldn'?t|can'?t|same|common|wrong)|(not|shouldn'?t|can'?t|do ?n'?t)[^.]{0,20}add[^.]{0,20}(denominator|bottom)|common\s+(denominator|bottom)/, 2),
          idea('Gives the correct answer 5/6', /\b5\/6\b/, 1),
        ],
        questions: [
          Q('core', 'Ravi says 1/2 + 1/3 = 2/5 because 1+1 = 2 and 2+3 = 5. What is his mistake?'),
          Q('core', 'Gita says 1/4 + 1/4 = 2/8. Is she right? What would you tell her?', {
            ideas: [idea('Says she is wrong', /\b(no|not right|not correct|wrong|incorrect|nahi|galat)\b/, 2), idea('Correct answer 2/4 or 1/2', /\b2\/4\b|\b1\/2\b/, 2), idea('Bottom number stays the same', /(denominator|bottom)[^.]{0,25}(same|stays?|remains?|not add|don'?t add)|same size/, 1)],
          }),
        ],
      },
    },
    misconceptions: [
      { id: 'add_across', label: 'Adds numerators AND denominators (1/2 + 1/3 = 2/5)', re: /(add|adding|added|plus)\b[^.]{0,12}\b(both|(tops?|numerators?)\s+and\s+(the\s+)?(bottoms?|denominators?)|(bottoms?|denominators?)\s+(also|too|as well))|\b1\s*\+\s*1\b[^.]{0,20}\b2\s*\+\s*3\b/, unless: NEG_ADD, probe: 'Ask: "Is 2/5 bigger or smaller than 1/2? So can 1/2 + 1/3 be smaller than 1/2? Draw it."', reteach: 'Use fraction strips to show why the pieces must be the same size before adding; a sum must be bigger than each part.' },
      { id: 'numerators_not_scaled', label: 'Found a common denominator but did not scale the numerators', re: /(?!)/, probe: 'Ask: "What does 1/2 become with 6 at the bottom?"', reteach: 'Practise rewriting a fraction with a new denominator before adding.' },
    ],
  },

  /* ------------------------------------------------------------------ 5 */
  {
    id: 'mixed_improper',
    name: 'Mixed numbers and improper fractions',
    aliases: [/\bmixed (numbers?|fractions?)\b/, /\bimproper\b/, /\bmore than (one|1) whole\b/, /\b\d+\s+\d\/\d+\b/, /\bconvert(ing)?\b[^.]{0,25}fractions?/, /\btop (number )?(is )?(bigger|larger)\b/],
    clarify: {
      struggled: [
        'Ask: "Is 5/4 more than one whole or less? Draw 5 quarter-pieces."',
        'Ask: "How many quarters make one whole? So how many wholes are in 7/4?"',
        'Ask: "What is left over after you take out the wholes?"',
      ],
      succeeded: [
        'Ask: "Can you turn 2 1/3 back into a fraction? Tell me your steps."',
        'Ask: "Show me 9/4 as a mixed number and explain what each part means."',
      ],
    },
    steps: {
      explain: {
        ideas: [
          idea('Improper: top number is bigger than (or equal to) the bottom / more than a whole', /(top|numerator)[^.]{0,30}(bigger|larger|greater|more|equal)[^.]{0,20}(bottom|denominator)|more than (a |one |1 )?whole|greater than (a |one |1 )?(whole|1)/, 2),
          idea('Mixed number = whole number plus a fraction', /whole\s*(number)?[^.]{0,20}(and|plus|\+|with)[^.]{0,20}fraction|part and (a )?whole/, 2),
          idea('Says how to convert (divide / count wholes)', /divid|÷|how many (times|wholes)|wholes? (in|make)|fit/, 1),
        ],
        questions: [
          Q('core', 'What is an improper fraction? How is it connected to a mixed number like 1 3/4?'),
          Q('easy', 'Is 5/4 more than one whole or less than one whole? How do you know?'),
        ],
      },
      example: {
        ideas: [
          idea('Gives an improper fraction', /\b(\d+)\/(\d+)\b/, 1),
          idea('Gives the matching mixed number', /\b\d+\s+\d\/\d+\b|\b\d+\s+and\s+\d\/\d+\b/, 2),
          idea('Uses a picture or object', /pizza|roti|chocolate|cake|apple|paper|ribbon|draw|picture|slices?/, 1),
        ],
        questions: [
          Q('core', 'Show me with pizzas: 7/4 pizzas. How many whole pizzas and how much extra is that?'),
          Q('easy', 'Give me an improper fraction and tell me how many wholes it has.'),
        ],
      },
      apply: {
        ideas: [idea('Gives an answer', /\b\d+\/\d+\b/, 1)],
        questions: [
          Q('core', 'Write 7/4 as a mixed number.', { ideas: [idea('Answer 1 3/4', /\b1\s*(and\s*)?3\/4\b/, 4)] }),
          Q('core', 'Write 2 1/3 as an improper fraction.', {
            ideas: [idea('Answer 7/3', /\b7\/3\b/, 4)],
            wrong: [{ id: 'side_by_side', label: 'Wrote the whole number and numerator side by side (21/3)', re: /\b21\/3\b|\b3\/3\b/, probe: 'Ask: "How many thirds are in 2 wholes? Then add the 1 extra third."', reteach: 'Count thirds in each whole with a drawing, then add the extra pieces.' }],
          }),
          Q('easy', 'How many whole ones are in 8/4? And in 5/4?', { ideas: [idea('8/4 has 2 wholes', /\b(2|two)\b/, 2), idea('5/4 has 1 whole and a quarter', /\b(1|one)\b/, 2)] }),
        ],
      },
      spot: {
        ideas: [
          idea('Says it is wrong', /\b(no|not right|not correct|wrong|incorrect|nahi|galat|mistake)\b/, 2),
          idea('Notices 5/4 is still improper / another whole can be taken out', /5\/4[^.]{0,30}(improper|more than|bigger|again|still|whole)|another\s+whole|still\s+(has|have)\s+a\s+whole|2\s*1\/4/, 3),
        ],
        questions: [
          Q('core', 'Arun writes 9/4 as the mixed number 1 5/4. What is wrong with that?'),
          Q('core', 'Neha says 3 1/2 means 3 × 1/2. Is she right?', {
            ideas: [idea('Says she is wrong', /\b(no|not right|not correct|wrong|incorrect|nahi|galat)\b/, 2), idea('Explains it is 3 plus 1/2', /3\s*(plus|and|\+)\s*(1\/2|half)|three and a half|3 wholes? and/, 3)],
          }),
        ],
      },
    },
    misconceptions: [
      { id: 'remainder_as_denominator', label: 'Confuses the remainder with the denominator when converting', re: /remainder[^.]{0,25}(denominator|bottom)/, probe: 'Ask: "In 9/4, what does the 4 tell us? Does it change when we take out wholes?"', reteach: 'Convert with pictures: group quarters into wholes, keep the piece size (denominator) the same.' },
      { id: 'side_by_side', label: 'Writes the whole number and numerator side by side (2 1/3 = 21/3)', re: /(?!)/, probe: 'Ask: "How many thirds are in 2 wholes?"', reteach: 'Count thirds in each whole with a drawing, then add the extra pieces.' },
    ],
  },

  /* ------------------------------------------------------------------ 6 */
  {
    id: 'fraction_of_quantity',
    name: 'Fraction of a quantity',
    aliases: [/\bfraction of (a|the)?\s*(number|quantity|set|group|amount)\b/, /\b\d\/\d+\s+of\s+\d+/, /\b(share|sharing)\b[^.]{0,20}\b(sweets?|marbles?|objects?|group)\b/, /\bhalf of\b|\bquarter of\b/, /\bof a (set|group|number)\b/],
    clarify: {
      struggled: [
        'Ask: "If I have 12 laddoos, how many are in each group when I make 4 equal groups?"',
        'Ask: "What does the bottom number tell you to do, and what does the top number tell you?"',
        'Ask: "Can you find half of 14 using sweets? How?"',
      ],
      succeeded: [
        'Ask: "Can you find 3/5 of 20 and tell me your steps?"',
        'Ask: "How would you check that 2/3 of 18 is 12?"',
      ],
    },
    steps: {
      explain: {
        ideas: [
          idea('Divide into equal groups (denominator = number of groups)', /(divid|split|share|group|÷)[^.]{0,35}(denominator|bottom|equal\s+(groups?|parts?)|\b\d+\s+(equal\s+)?(groups?|parts?))/, 2),
          idea('Then take the number of groups the numerator says (multiply)', /(multipl|times|take|count|then|collect)[^.]{0,35}(numerator|top|\d+\s+(groups?|parts?))/, 2),
        ],
        questions: [
          Q('core', 'How do you find 3/4 of 12? Tell me the steps.'),
          Q('easy', 'How would you find half of 10 sweets?'),
        ],
      },
      example: {
        ideas: [
          idea('Gives a real situation', /sweets?|laddoo|ladoo|marbles?|pencils?|rupees|money|children|students|apples?|mangoes|books|cards|stickers|class|chocolate/, 2),
          idea('Gives a fraction and a number', /\b\d\/\d+\b[^.]{0,20}\b\d+\b/, 1),
          idea('Says the answer', /(=|equals?|is|answer)\s*\d+/, 1),
        ],
        questions: [
          Q('core', 'Tell me a real situation where you need a fraction of a number, and what the answer would be.'),
          Q('easy', 'Think of 12 sweets shared in a group. Tell me one fraction of the sweets and how many that is.'),
        ],
      },
      apply: {
        ideas: [idea('Gives a number', /\b\d+\b/, 1)],
        questions: [
          Q('core', 'Find 3/5 of 20.', { ideas: [idea('Answer 12', /(?<![÷\/])\b12\b(?!\s*(÷|\/|divided|×|x\b|times|by\b))/, 4)], wrong: [{ id: 'stops_after_divide', label: 'Divided but forgot to take 3 groups (answer 4)', re: /(=|equals?|is|answer)\s*4\b|^\s*4\s*$/, probe: 'You found 1/5 of 20. How many fifths do we need?', reteach: 'Two-step practice: first find one part (÷ denominator), then take the number of parts asked.' }] }),
          Q('core', 'Find 2/3 of 18.', { ideas: [idea('Answer 12', /(?<![÷\/])\b12\b(?!\s*(÷|\/|divided|×|x\b|times|by\b))/, 4)], wrong: [{ id: 'stops_after_divide', re: /(=|equals?|is|answer)\s*6\b|^\s*6\s*$/ }] }),
          Q('easy', 'What is half of 14?', { ideas: [idea('Answer 7', /(?<![÷\/])\b7\b(?!\s*(÷|\/|divided|×|x\b|times|by\b))/, 4)] }),
        ],
      },
      spot: {
        ideas: [
          idea('Says it is wrong / incomplete', /\b(no|not right|not correct|wrong|incorrect|nahi|galat|mistake|forgot|missed)\b/, 2),
          idea('Explains: still need to take the numerator number of groups (multiply by 3 / answer 9)', /(multipl|times|×|take|three|3)\s*(groups?|parts?|times|by 3)?|\b9\b/, 3),
        ],
        questions: [
          Q('core', 'Divya says 3/4 of 12 is 3, because 12 ÷ 4 = 3. What did she forget?'),
          Q('core', 'Imran says 1/5 of 20 is 100. Does that make sense? What would you tell him?', {
            ideas: [idea('Says it is not sensible / too big', /\b(no|not|wrong|too (big|large|much)|bigger than|can'?t)\b/, 2), idea('Correct answer 4 (20 ÷ 5)', /\b4\b/, 3)],
          }),
        ],
      },
    },
    misconceptions: [
      { id: 'stops_after_divide', label: 'Divides by the denominator but forgets to take the numerator\'s number of parts', re: /(?!)/, probe: 'Ask: "You found one part. How many parts does the fraction ask for?"', reteach: 'Two-step practice: find one part, then take the number of parts asked.' },
      { id: 'divides_by_numerator', label: 'Divides by the numerator instead of the denominator', re: /(divid|÷)[^.]{0,15}(by\s+)?(the\s+)?(numerator|top)/, unless: /\b(not|n't)\b/, probe: 'Ask: "For 1/4 of 12, how many equal groups should we make?"', reteach: 'The denominator names how many equal groups; the numerator how many groups to take.' },
    ],
  },
];

// Assign stable ids and attach default step metadata to each question.
for (const c of concepts) {
  for (const stepId of Object.keys(c.steps)) {
    c.steps[stepId].questions.forEach((q, i) => { q.id = `${c.id}.${stepId}.${i + 1}`; q.stepId = stepId; });
  }
}

const byId = Object.fromEntries(concepts.map((c) => [c.id, c]));

function inspectable(c) {
  const rx = (r) => r.source;
  return {
    id: c.id,
    name: c.name,
    aliases: c.aliases.map(rx),
    weakAliases: (c.weak || []).map(rx),
    steps: Object.fromEntries(Object.entries(c.steps).map(([sid, s]) => [sid, {
      defaultIdeas: s.ideas.map((i) => ({ label: i.label, pattern: rx(i.re), weight: i.weight })),
      questions: s.questions.map((q) => ({ id: q.id, level: q.level, text: q.text, ideas: (q.ideas || []).map((i) => ({ label: i.label, pattern: rx(i.re), weight: i.weight })), wrong: (q.wrong || []).map((w) => ({ id: w.id, pattern: rx(w.re) })) })),
    }])),
    misconceptions: c.misconceptions.map((m) => ({ id: m.id, label: m.label, pattern: rx(m.re), probe: m.probe, reteach: m.reteach })),
  };
}

module.exports = { concepts, byId, DEFAULT_STEPS, inspectable, NEG_ADD };
