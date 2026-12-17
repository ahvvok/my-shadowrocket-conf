import { TextDecoder } from "fastestsmallesttextencoderdecoder"

const toBodyCustomizer = (...bodyCustomizers) => bodyCustomizers.reverse().reduce((bodyCustomizer, factory) => factory(bodyCustomizer), () => ({}))

const jsonBodyCustomizer = (next) => (request, response) => {
  const decoded = new TextDecoder().decode(response.body)
  console.log("[JSON]", decoded)
  return next(request, response)
}

$done(toBodyCustomizer(jsonBodyCustomizer)($request, $response))
