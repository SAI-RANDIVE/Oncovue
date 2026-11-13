"""
8-bit (dynamic, weights-only) quantization of the classifier ONNX models so they fit free hosting limits.
Only MatMul/Gemm weights are quantized (ConvNeXt keeps most weights there); convolutions and the classifier head
(shared with the in-graph heatmap) stay float.

  python ml/quantize_models.py <in.onnx> <out.onnx> [...pairs]
"""
import sys

import onnx
from onnxruntime.quantization import QuantType, quantize_dynamic

args = sys.argv[1:]
for src, dst in zip(args[::2], args[1::2]):
    m = onnx.load(src)
    g = m.graph
    inits = {t.name: t for t in g.initializer}
    # The in-graph heatmap (Einsum) shares the classifier weight with the Gemm head; the quantizer's pre-optimisation
    # may transpose that shared tensor. Give the Einsum its own private copy so it is untouched.
    for n in g.node:
        if n.op_type != "Einsum":
            continue
        for k, name in enumerate(n.input):
            if name in inits:
                copy = onnx.TensorProto(); copy.CopyFrom(inits[name]); copy.name = name + "__cam"
                g.initializer.append(copy); n.input[k] = copy.name
    tmp = dst + ".tmp.onnx"
    onnx.save(m, tmp)
    shared = {i for n in g.node if n.op_type == "Einsum" for i in n.input}
    keep = [n.name for n in g.node if n.op_type in ("MatMul", "Gemm") and any(i.replace("__cam", "") in {x.replace("__cam", "") for x in shared} for i in n.input)]
    quantize_dynamic(tmp, dst, weight_type=QuantType.QInt8, op_types_to_quantize=["MatMul", "Gemm"], per_channel=True, nodes_to_exclude=keep)
    import os; os.remove(tmp)
    print("quantized", src, "->", dst, "(kept float:", keep, ")")
