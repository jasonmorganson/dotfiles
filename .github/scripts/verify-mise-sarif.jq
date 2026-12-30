# Mise exits 1 for findings. Never replace a good analysis with a failed scan.
def populated: type == "string" and length > 0;
length == 1 and (.[0] |
  .version == "2.1.0" and (.runs | length == 1) and
  (.runs[0] |
    .tool.driver.name == "mise audit" and
    (.invocations | length > 0) and
    all(.invocations[];
      .executionSuccessful == true and
      all(.toolExecutionNotifications[]?; .level == "note")) and
    (.results | type == "array") and
    ($status == (if .results == [] then 0 else 1 end)) and
    all(.results[];
      (.ruleId | populated) and (.message.text | populated) and
      (.locations[0].physicalLocation |
        (.artifactLocation.uri | populated) and (.region.startLine > 0)))
  )
)
