# Lip-sync alignment references

This implementation uses `Harveenchadha/vakyansh-wav2vec2-hindi-him-4200` as the default Hindi CTC acoustic model. Its Hugging Face card identifies a MIT license, Hindi training data, 16 kHz input requirement, and `AutoProcessor`/`AutoModelForCTC` usage. The card notes its reported Common Voice WER and that it lacks an external language model; forced alignment uses the known transcript, but pronunciation mismatches can still reduce alignment quality.

[Model card]: https://huggingface.co/Harveenchadha/vakyansh-wav2vec2-hindi-him-4200 "Vakyansh Hindi wav2vec2 model card"

The CTC frame-to-transcript Viterbi path follows the state-transition and backtracking approach described in PyTorch Audio's forced-alignment tutorial. CTC alignment yields token/frame timing; mapping those token spans to visible mouth shapes is a separate approximate viseme-mapping layer, so it should not be described as exact articulatory phoneme truth.

[Forced-alignment tutorial]: https://docs.pytorch.org/audio/stable/tutorials/forced_alignment_tutorial.html "PyTorch Audio CTC forced alignment tutorial"
