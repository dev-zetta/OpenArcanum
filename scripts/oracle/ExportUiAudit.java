// Local analysis output only. Do not commit decompiled retail code or project databases.
// @category OpenArcanum.Oracle
import ghidra.app.script.GhidraScript;
import ghidra.app.decompiler.DecompInterface;
import ghidra.app.decompiler.DecompileResults;
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Data;
import ghidra.program.model.listing.DataIterator;
import ghidra.program.model.listing.Function;
import ghidra.program.model.symbol.Reference;
import ghidra.program.model.symbol.ReferenceIterator;
import com.google.gson.GsonBuilder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class ExportUiAudit extends GhidraScript {
    private static final String[] UI_KEYWORDS = new String[] {
        "art\\interface\\", "art/interface/", "inttop", "intbotom", "charmaint", "pdoll",
        "inventor", "bookmain", "bookside", "schematicbase", "mapmain", "fatebase",
        "loot", "barter", "rest", "saveload", "mainmenu", "chargen", "options",
        "worldmap", "townmap", "dialoguewindow", "skillro", "spellro", "combinerot",
        "apbar", "clktimestrip", "meshealthbar", "mesfatiguebar", "charspells",
        "skillswindow", "techwindow", "portrait\\", "portrait/", "dialog",
        "ui_", "tig_window", "dlg_", "keybind", "tooltip", "cursor", "font"
    };

    private static boolean matchesUiString(String value, String filter) {
        String lower = value.toLowerCase(Locale.ROOT);
        if (filter != null && !filter.isEmpty() && !filter.equals("all")) {
            return lower.contains(filter.toLowerCase(Locale.ROOT));
        }
        if (lower.endsWith(".art") || lower.endsWith(".bmp") || lower.endsWith(".mes") || lower.endsWith(".ft")) {
            if (lower.contains("interface") || lower.contains("portrait") || lower.contains("worldmap")
                || lower.contains("townmap") || lower.contains("cursor") || lower.contains("font")
                || lower.contains("ui") || lower.contains("dlg") || lower.contains("menu")
                || lower.contains("char") || lower.contains("inv") || lower.contains("book")
                || lower.contains("schem") || lower.contains("spell") || lower.contains("skill")
                || lower.contains("barter") || lower.contains("loot") || lower.contains("rest")
                || lower.contains("save") || lower.contains("fate") || lower.contains("opt")) {
                return true;
            }
        }
        for (String kw : UI_KEYWORDS) {
            if (lower.contains(kw)) return true;
        }
        return false;
    }

    @Override
    public void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length < 1) {
            throw new IllegalArgumentException("Expected output directory [modeOrFilter]");
        }
        Path outDir = Path.of(args[0]);
        Files.createDirectories(outDir);
        String mode = args.length >= 2 ? args[1] : "all";

        if (mode.startsWith("decompile:")) {
            runDecompileMode(outDir, mode.substring("decompile:".length()));
            return;
        }

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("program", currentProgram.getName());
        report.put("sha256", currentProgram.getExecutableSHA256());
        report.put("imageBase", currentProgram.getImageBase().toString());
        report.put("functionCount", currentProgram.getFunctionManager().getFunctionCount());
        report.put("filter", mode);

        List<Map<String, Object>> uiStrings = new ArrayList<>();
        Map<String, Set<String>> functionToStrings = new LinkedHashMap<>();
        Map<String, Function> functionByAddr = new LinkedHashMap<>();

        DataIterator dataIt = currentProgram.getListing().getDefinedData(true);
        while (dataIt.hasNext() && !monitor.isCancelled()) {
            Data d = dataIt.next();
            if (!d.hasStringValue()) continue;
            Object valObj = d.getValue();
            if (!(valObj instanceof String)) continue;
            String val = ((String) valObj).trim();
            if (val.length() < 3 || val.length() > 160) continue;
            if (!matchesUiString(val, mode)) continue;

            Address addr = d.getAddress();
            ReferenceIterator refs = currentProgram.getReferenceManager().getReferencesTo(addr);
            List<Map<String, String>> xrefs = new ArrayList<>();
            while (refs.hasNext()) {
                Reference ref = refs.next();
                Address from = ref.getFromAddress();
                Function fn = getFunctionContaining(from);
                Map<String, String> xr = new LinkedHashMap<>();
                xr.put("from", from.toString());
                if (fn != null) {
                    String fnAddr = fn.getEntryPoint().toString();
                    xr.put("function", fn.getName());
                    xr.put("functionAddress", fnAddr);
                    functionByAddr.put(fnAddr, fn);
                    functionToStrings.computeIfAbsent(fnAddr, k -> new LinkedHashSet<>()).add(val);
                }
                xrefs.add(xr);
            }
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("address", addr.toString());
            entry.put("value", val);
            entry.put("xrefCount", xrefs.size());
            entry.put("xrefs", xrefs);
            uiStrings.add(entry);
        }

        // Rank functions by number of distinct UI strings referenced
        List<Map.Entry<String, Set<String>>> ranked = new ArrayList<>(functionToStrings.entrySet());
        ranked.sort((a, b) -> Integer.compare(b.getValue().size(), a.getValue().size()));

        List<Map<String, Object>> topFunctions = new ArrayList<>();
        for (int i = 0; i < Math.min(80, ranked.size()); i++) {
            Map.Entry<String, Set<String>> e = ranked.get(i);
            Function fn = functionByAddr.get(e.getKey());
            Map<String, Object> fInfo = new LinkedHashMap<>();
            fInfo.put("address", e.getKey());
            fInfo.put("name", fn != null ? fn.getName() : "unknown");
            fInfo.put("uiStringCount", e.getValue().size());
            fInfo.put("strings", new ArrayList<>(e.getValue()));
            topFunctions.add(fInfo);
        }

        report.put("matchedStringCount", uiStrings.size());
        report.put("referencingFunctionCount", functionToStrings.size());
        report.put("topUiFunctions", topFunctions);
        report.put("uiStrings", uiStrings);

        Files.writeString(
            outDir.resolve("ui-audit-summary.json"),
            new GsonBuilder().setPrettyPrinting().create().toJson(report) + "\n"
        );
        println("UI_AUDIT_DONE strings=" + uiStrings.size() + " functions=" + functionToStrings.size());
    }

    private void runDecompileMode(Path outDir, String csvAddresses) throws Exception {
        String[] parts = csvAddresses.split(",");
        DecompInterface decomp = new DecompInterface();
        List<Map<String, Object>> results = new ArrayList<>();
        try {
            if (!decomp.openProgram(currentProgram)) {
                throw new IllegalStateException("Failed to open decompiler");
            }
            for (String raw : parts) {
                String clean = raw.trim();
                if (clean.isEmpty()) continue;
                Address addr = toAddr(clean);
                Function fn = getFunctionContaining(addr);
                if (fn == null) fn = getFunctionAt(addr);
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("requested", clean);
                if (fn == null) {
                    row.put("ok", false);
                    row.put("error", "No function at address");
                    results.add(row);
                    continue;
                }
                row.put("function", fn.getName());
                row.put("entryPoint", fn.getEntryPoint().toString());
                DecompileResults dr = decomp.decompileFunction(fn, 45, monitor);
                row.put("ok", dr.decompileCompleted());
                if (dr.decompileCompleted()) {
                    String filename = "fn-" + fn.getEntryPoint().toString() + ".c";
                    Files.writeString(outDir.resolve(filename), dr.getDecompiledFunction().getC());
                    row.put("file", filename);
                } else {
                    row.put("error", dr.getErrorMessage());
                }
                results.add(row);
            }
        } finally {
            decomp.dispose();
        }
        Map<String, Object> manifest = new LinkedHashMap<>();
        manifest.put("program", currentProgram.getName());
        manifest.put("sha256", currentProgram.getExecutableSHA256());
        manifest.put("results", results);
        Files.writeString(
            outDir.resolve("decompile-manifest.json"),
            new GsonBuilder().setPrettyPrinting().create().toJson(manifest) + "\n"
        );
        println("UI_DECOMPILE_DONE count=" + results.size());
    }
}
