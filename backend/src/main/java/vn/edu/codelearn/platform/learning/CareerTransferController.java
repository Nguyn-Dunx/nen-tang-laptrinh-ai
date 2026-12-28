package vn.edu.codelearn.platform.learning;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.codelearn.platform.common.ApiException;

@RestController
@RequestMapping("/api/v1/admin/careers/transfer")
class CareerTransferController {
    private final CareerTransfer transfer;

    CareerTransferController(CareerTransfer transfer) {
        this.transfer = transfer;
    }

    @GetMapping("/export")
    ResponseEntity<CareerTransfer.File> download(@RequestParam(defaultValue = "") String slug) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("Content-Disposition", "attachment; filename=edusky-careers.json")
                .body(transfer.download(slug));
    }

    @GetMapping("/history")
    List<CareerTransfer.Entry> history() {
        return transfer.history();
    }

    @PostMapping(
            path = {"/preview", "/confirm/{ticket}"},
            consumes = "application/json")
    CareerTransfer.Preview upload(
            @PathVariable(required = false) UUID ticket,
            @RequestParam(required = false) List<String> resolve,
            HttpServletRequest request)
            throws IOException {
        byte[] bytes = request.getInputStream().readNBytes(CareerTransfer.MAX_BYTES + 1);
        if (bytes.length > CareerTransfer.MAX_BYTES)
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "CAREER_FILE_TOO_LARGE");
        try {
            return transfer.process(bytes, ticket, resolve == null ? List.of() : resolve);
        } catch (ConcurrencyFailureException | DataIntegrityViolationException ex) {
            throw CareerTransfer.stale();
        }
    }
}
