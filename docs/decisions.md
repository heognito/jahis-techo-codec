# Design decisions

English | [日本語](decisions.ja.md)

Only decisions that are still valid are listed. When one changes, rewrite it. The history is in git.

## The encoding is never guessed

Bytes are read as Shift_JIS, as in the specification, unless the caller says `utf-8`. Strings are accepted for data that was converted correctly before. The documents recommend the original bytes for QR codes, because a reader that guesses the encoding can break the text.

**Not chosen**: detecting UTF-8. Some half-width katakana in Shift_JIS are also valid UTF-8, and a wrong guess would change the name of a medicine.

**Not chosen**: separate functions for text. The type of the argument already tells the difference, and the result has the same type.

## Broken values are warnings, unreadable data is an error

Real data has mistakes, and a person has to check the result anyway. One bad date must not hide the medicines. So a value that cannot be read becomes `null`, with a warning on its record. An error is thrown only when nothing useful can be returned, or when the result would be misleading, as with one part of divided data.

**Not chosen**: a strict mode. An application can decide by itself what to do with `warnings`.

## Nothing is dropped silently

`parse()` returns what most applications need, and warns with `unmapped_data` about the rest. `describe()` and `layOutSlips()` include even unknown records and fields. New versions of the specification have only added to the format, so data that is newer than the library is still useful.

## Each record has its own payload

People want to delete one visit without leaving its content in the original of another. So `payload` holds only the shared lines and the lines of that record, and reading it again gives the same record.

**Accepted**: the payload of a record is not identical to the scanned bytes when these held several records.

**Accepted**: the shared lines are repeated, so the result can be much larger than the data. Above about 16 MB of repetition, `too_complex` stops the reading, because a payload of 50 kB could otherwise use up the memory. An application cannot prevent this with a limit for the size alone, as a real notebook can be larger than that.

## Amounts are strings

`0.1` cannot be stored exactly as a number. Amounts of medicine must not change by rounding, so the application chooses how to calculate.

## Directions are not interpreted

Texts such as `分３ 毎食後` are free text, and each pharmacy writes them differently. A wrong guess could change how someone takes a medicine. This belongs in an application that can ask the person.

## Headings are in Japanese

The headings are terms of the format, and the values next to them are in Japanese too. `recordNumber` and `index` let an application use its own.

## Creating data is experimental and separate

Few people can check data against the systems of pharmacies, and a mistake there affects someone's medicine. So `encode()` has its own entry point until it has been used with real systems. It refuses everything it cannot write exactly, because nobody would notice a value that was shortened.

It writes the newest version by default, and an older one only when asked. It never lowers the version or drops a value by itself, because the person who shows the code would not know what is missing.

**Not chosen**: accepting the result of `parse()`. It has less than the format requires, so the gaps would have to be guessed.

## No runtime dependencies

The library handles medical data, and users should be able to check everything they run. The standard `TextDecoder` reads Shift_JIS, so nothing else is needed.

## ES modules only

A single format avoids loading the library twice and keeps the package small. All supported versions of Node.js can also load it with `require()`.
